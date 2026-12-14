// Intercept all unhandled promise rejections globally
window.addEventListener('unhandledrejection', (event) => {
  event.preventDefault();
  console.warn('⚠️ [Global Admin Promise Rejection Caught]:', event.reason);
});

import { render } from 'solid-js/web';
import './index.css';
import App from './App.jsx';

render(() => <App />, document.getElementById('root'));
