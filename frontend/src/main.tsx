import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/components/ui/Toast';
import './App.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);


// check the java version

// $env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.12.101-hotspot"
// $env:Path = "$env:JAVA_HOME\bin;" + $env:Path
// java --version

// JWT error solve command

// Get-Content .env | Where-Object { $_ -match '^[^#].*=' } | ForEach-Object {
//     $name, $value = $_ -split '=', 2
//         [Environment]::SetEnvironmentVariable($name.Trim(), $value.Trim(' "'''), "Process")
// }
