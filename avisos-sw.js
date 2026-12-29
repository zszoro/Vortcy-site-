// Recebe a notificação mesmo com a página fechada.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* sem texto */ }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Vortcy', { body: d.texto || '', icon: '/img/icone.png', badge: '/img/aviso.png', lang: 'pt-BR' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((l) => (l[0] ? l[0].focus() : self.clients.openWindow('/avisos'))));
});
