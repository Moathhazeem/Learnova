import React, { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import './config/i18n';
import './index.css';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext';

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "Placeholder";

ReactDOM.createRoot(document.getElementById('root')).render(
  <StrictMode>
    <GoogleOAuthProvider clientId={clientId}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </GoogleOAuthProvider>
  </StrictMode>
);
