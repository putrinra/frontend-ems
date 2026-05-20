// frontend-ems/src/pages/ecowatch/ecowatchApi.js
/**
 * ECOWatch API helpers.
 *
 * Energy endpoints (backend/api/routes/energy.py):
 *   /energy              – per-tag time series (kWh or kW, delta or raw)
 *   /energy/by-node      – aggregated by node prefix
 *   /energy/by-device    – aggregated by device
 *   /energy/by-area      – aggregated by configured area node (level-aware)
 *   /energy/realtime     – latest kW reading per tag
 *   /energy/tou          – TOU period breakdown
 *   /energy/devices      – list of devices with energy tags
 *   /energy/tree         – fallback hierarchy tree (tag-prefix based)
 *
 * Config endpoints (backend/api/routes/ecowatch_config.py):
 *   /ecowatch-config/area-tree  – user-defined area hierarchy tree (preferred)
 *   /ecowatch-config/area-nodes – flat list of area nodes with tag assignments
 *   /ecowatch-config/tou        – TOU settings
 *   /ecowatch-config/targets    – usage targets
 *  /ecowatch-config/conversions  – conversion factors (e.g., tce)
 */

export const ENERGY_ENDPOINT = "/api/energy";
export const ENERGY_BY_NODE_ENDPOINT = "/api/energy/by-node";
export const ENERGY_BY_DEV_ENDPOINT = "/api/energy/by-device";
export const ENERGY_BY_AREA_ENDPOINT = "/api/energy/by-area";
export const ENERGY_REALTIME_EP = "/api/energy/realtime";
export const ENERGY_TOU_ENDPOINT = "/api/energy/tou";
export const ENERGY_DEVICES_ENDPOINT = "/api/energy/devices";
export const ENERGY_TREE_ENDPOINT = "/api/energy/tree";

export const AREA_CONFIG_TREE_ENDPOINT = "/api/ecowatch-config/area-tree";
export const AREA_CONFIG_NODES_ENDPOINT = "/api/ecowatch-config/area-nodes";
export const AREA_CONFIG_TOU_ENDPOINT = "/api/ecowatch-config/tou";
export const AREA_CONFIG_TARGETS_ENDPOINT = "/api/ecowatch-config/targets";
export const AREA_CONFIG_CONVERSIONS_ENDPOINT =
  "/api/ecowatch-config/conversions";

export const DEFAULT_ECOWATCH_TREE = [
  { title: "Loading…", key: "loading:root", children: [] },
];

// ---------------------------------------------------------------------------
// Area tree — with optional unit filter
// ---------------------------------------------------------------------------

/**
 * Fetch area tree nodes and build a hierarchy tree.
 * unitHint: "kWh" | "kW" | null
 * Falls back to tag-prefix tree if no areas configured.
 */
export async function fetchEcowatchAreaTree(unitHint = null) {
  try {
    const res = await fetch(AREA_CONFIG_NODES_ENDPOINT, {
      credentials: "include",
    });
    if (res.ok) {
      const payload = await res.json();
      const nodes = payload?.data;
      if (Array.isArray(nodes) && nodes.length > 0) {
        const tree = _buildFilteredTree(nodes, unitHint);
        if (tree.length > 0) return tree;
      }
    }
  } catch {
    // fall through
  }

  try {
    const res = await fetch(ENERGY_TREE_ENDPOINT, { credentials: "include" });
    if (!res.ok) return DEFAULT_ECOWATCH_TREE;
    const payload = await res.json();
    const tree = payload?.tree;
    if (!Array.isArray(tree) || tree.length === 0) return DEFAULT_ECOWATCH_TREE;
    return tree;
  } catch {
    return DEFAULT_ECOWATCH_TREE;
  }
}

/**
 * Fetch flat area nodes list.
 * @param {string|null} unitHint - e.g., 'kWh' or 'kW' to filter returned nodes
 */
export async function fetchAreaNodes(unitHint = null) {
  try {
    const params = unitHint ? `?unit=${encodeURIComponent(unitHint)}` : "";
    const res = await fetch(`${AREA_CONFIG_NODES_ENDPOINT}${params}`, {
      credentials: "include",
    });

    if (res.ok) {
      const payload = await res.json();
      return payload?.data || [];
    }
  } catch {
    /* ignore */
  }
  return [];
}

function _buildFilteredTree(nodes, unitHint) {
  const nodeMap = {};
  nodes.forEach((n) => {
    nodeMap[n.id] = n;
  });

  const passesUnit = (n) => {
    if (!unitHint) return true;
    if (!n.unit) return true;
    return n.unit.toLowerCase() === unitHint.toLowerCase();
  };

  const isVisible = (nodeId) => {
    const n = nodeMap[nodeId];
    if (!n) return false;
    if (passesUnit(n)) return true;
    return nodes.some(
      (child) => child.parent_id === nodeId && isVisible(child.id),
    );
  };

  function buildChildren(parentId) {
    return nodes
      .filter((n) => n.parent_id === parentId && isVisible(n.id))
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
      .map((n) => ({
        title: n.name,
        key: `area:${n.id}`,
        area_id: n.id,
        level: n.level,
        children: buildChildren(n.id),
        device_id: n.device_id || null,
        payload_tag: n.payload_tag || null,
        value_mode: n.value_mode || null,
        unit: n.unit || null,
      }));
  }

  return buildChildren(null);
}

// ---------------------------------------------------------------------------
// Filter resolution — convert checkedAreaNodes → API query params
// ---------------------------------------------------------------------------

/**
 * Resolve checked tree nodes to API filter param objects.
 * Returns array of {device_id, node, area_id} (any may be null).
 */
export function resolveAreaFilters(checkedAreaNodes) {
  if (!checkedAreaNodes || checkedAreaNodes.length === 0) return [];

  const filters = [];
  const seen = new Set();

  for (const n of checkedAreaNodes) {
    const key = n.key || "";

    if (key.startsWith("area:")) {
      const areaId = n.area_id || parseInt(key.slice(5), 10);
      if (n.device_id) {
        const sig = `area:${areaId}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          filters.push({ device_id: n.device_id, node: null, area_id: areaId });
        }
      } else {
        const sig = `area-all:${areaId}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          filters.push({ device_id: null, node: null, area_id: areaId });
        }
      }
    } else if (key.startsWith("node:")) {
      const parts = key.split(":");
      const sig = `${parts[1]}|${parts.slice(2).join(":")}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        filters.push({
          device_id: parts[1],
          node: parts.slice(2).join(":"),
          area_id: null,
        });
      }
    } else if (key.startsWith("device:")) {
      const devId = key.slice(7);
      const sig = `dev:${devId}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        filters.push({ device_id: devId, node: null, area_id: null });
      }
    }
  }

  return filters;
}

/** Returns the first filter object (for single-stream pages). */
export function getFirstFilter(checkedAreaNodes) {
  const filters = resolveAreaFilters(checkedAreaNodes);
  return filters[0] || {};
}

// ---------------------------------------------------------------------------
// URL builder
// ---------------------------------------------------------------------------

export function buildUrl(base, params = {}) {
  const url = new URL(base, window.location.origin);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      url.searchParams.set(k, String(v));
    }
  }
  return url.pathname + url.search;
}
