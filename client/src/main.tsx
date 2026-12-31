import { ScrollMotion } from './explorer/ScrollMotion';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import App from './App';
import AuthBootstrap from './components/auth/AuthBootstrap';
import './index.css';
import { store } from './store/store';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <AuthBootstrap>
          <ScrollMotion>
            <App />
          </ScrollMotion>
        </AuthBootstrap>
      </BrowserRouter>
    </Provider>
  </React.StrictMode>,
);
