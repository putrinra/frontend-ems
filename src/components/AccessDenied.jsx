import React from 'react';
import { Result, Button, theme } from 'antd';
import { useNavigate } from 'react-router-dom';

const AccessDenied = () => {
  const navigate = useNavigate();
  const { token } = theme.useToken(); 

  return (
    <div style={{ 
      display: 'flex', 
      justifyContent: 'center', 
      alignItems: 'center', 
      height: '100%', 
      minHeight: '60vh',
      
      backgroundColor: token.colorBgContainer, 
      borderRadius: '8px'
    }}>
      <Result
        status="403"
        title="403 - Access Denied"
        subTitle="Oopss, you don't have permission to access this page."
        extra={
          <Button type="primary" onClick={() => navigate(-1)}>
            Back
          </Button>
        }
      />
    </div>
  );
};

export default AccessDenied;