import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  app.innerHTML = `
    <main class="screen">
      <h1 class="brand">POC-AI</h1>
      <p class="lede">Scaffold del Step 00. La UI completa llega en las siguientes fases.</p>
    </main>
  `;
}
