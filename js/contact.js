const dialog = document.querySelector('#contact-dialog');
const form = document.querySelector('#contact-form');
const error = document.querySelector('#contact-error');
const done = document.querySelector('#contact-done');
const send = form.querySelector('[type="submit"]');

document.querySelector('#contact-open').addEventListener('click', () => {
  if (!send.disabled) {
    form.hidden = false;
    done.hidden = true;
    error.textContent = '';
  }
  dialog.showModal();
  if (!form.hidden) form.elements.contact.focus();
});
document.querySelector('#contact-close').addEventListener('click', () => dialog.close());

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (send.disabled) return;
  const details = Object.fromEntries(new FormData(form));
  error.textContent = '';
  send.disabled = true;
  send.textContent = 'Sending…';
  try {
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(details)
    });
    const result = await response.json();
    if (response.status === 400 || response.status === 429) {
      error.textContent = result.error;
      return;
    }
    if (response.status !== 201 || result.ok !== true) throw new Error('Save failed');
    form.reset();
    form.hidden = true;
    done.hidden = false;
    if (dialog.open) document.querySelector('#contact-close').focus();
  } catch {
    error.textContent = 'Could not send your inquiry. Try again or email info@syncqtech.com.';
  } finally {
    send.disabled = false;
    send.textContent = 'Send inquiry';
  }
});
