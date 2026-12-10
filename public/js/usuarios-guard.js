let currentUser = null;

try {
  currentUser = JSON.parse(localStorage.getItem('user') || 'null');
} catch (error) {
  currentUser = null;
}

if (!localStorage.getItem('token')) {
  window.location.replace('/login');
} else if (!currentUser || currentUser.rol !== 'admin') {
  window.location.replace('/dashboard');
}
