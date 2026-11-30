import React from 'react';
import ReactDOM from 'react-dom/client';
import { flushSync } from 'react-dom';
import App from './App.jsx';
import './index.css';
import './styles/safestay-taste.css';

const root = ReactDOM.createRoot(document.getElementById('root'));
flushSync(() => {
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
});
