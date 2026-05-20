// frontend-ems/src/components/SuccessActionModal.jsx
import React from 'react';
import { KeyRound } from 'lucide-react';

export default function SuccessActionModal({
    isOpen,
    title,
    message,
    onClose,
    onAction,
    actionText = 'Export',
    cancelText = 'Ok',
    icon = <KeyRound size={32} />
}) {
    if (!isOpen) return null;

    return (
        <div className="um-modal-backdrop" role="presentation" style={{ zIndex: 9999 }}>
            <div
                className="um-modal"
                role="dialog"
                style={{ maxWidth: '400px', textAlign: 'center', padding: '32px 24px' }}
            >
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px', color: '#10b981' }}>
                    <div style={{ background: '#d1fae5', padding: '16px', borderRadius: '50%' }}>
                        {icon}
                    </div>
                </div>

                <h3 style={{ margin: '0 0 12px 0', fontSize: '1.25rem', color: '#1f2937' }}>{title}</h3>

                <p style={{ color: '#4b5563', fontSize: '0.95rem', marginBottom: '28px', lineHeight: '1.5' }}>
                    {message}
                </p>

                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                    <button
                        type="button"
                        className="um-modal-secondary"
                        onClick={onClose}
                        style={{ flex: 1, padding: '10px' }}
                    >
                        {cancelText}
                    </button>
                    <button
                        type="button"
                        className="um-modal-primary"
                        onClick={onAction}
                        style={{ flex: 1, padding: '10px' }}
                    >
                        {actionText}
                    </button>
                </div>
            </div>
        </div>
    );
}