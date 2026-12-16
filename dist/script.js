// Nav scroll
window.addEventListener('scroll', function() {
  var nav = document.getElementById('nav');
  if (nav) {
    nav.classList.toggle('scrolled', window.scrollY > 40);
  }
});

// Mobile menu
function closeMenu() {
  var burger = document.getElementById('burger');
  var mobMenu = document.getElementById('mob-menu');
  if (burger) burger.classList.remove('open');
  if (mobMenu) mobMenu.classList.remove('open');
}

var burger = document.getElementById('burger');
if (burger) {
  burger.addEventListener('click', function() {
    this.classList.toggle('open');
    var mobMenu = document.getElementById('mob-menu');
    if (mobMenu) {
      mobMenu.classList.toggle('open');
    }
  });
}

// Form submit
var contactForm = document.getElementById('contact-form');
if (contactForm) {
  contactForm.addEventListener('submit', function(e) {
    e.preventDefault();
    var btn = document.getElementById('form-submit');
    if (!btn) return;
    btn.textContent = 'Sending…';
    btn.disabled = true;

    var data = new FormData(contactForm);
    fetch(contactForm.action, {
      method: contactForm.method,
      body: data,
      headers: {
        'Accept': 'application/json'
      }
    }).then(function(response) {
      if (response.ok) {
        btn.textContent = '✓ Message sent! We will be in touch soon.';
        btn.style.background = 'var(--forest)';
        contactForm.reset();
      } else {
        response.json().then(function(data) {
          if (Object.hasOwn(data, 'errors')) {
            btn.textContent = data.errors.map(function(err) { return err.message }).join(', ');
          } else {
            btn.textContent = 'Oops! There was a problem submitting your form';
          }
          btn.disabled = false;
        });
      }
    }).catch(function(error) {
      btn.textContent = 'Oops! There was a problem submitting your form';
      btn.disabled = false;
    });
  });
}

// Notify submit
var notifyForm = document.getElementById('notify-form');
if (notifyForm) {
  notifyForm.addEventListener('submit', function(e) {
    e.preventDefault();
    var btn = document.getElementById('notify-btn');
    if (!btn) return;
    btn.textContent = 'Subscribing…';
    btn.disabled = true;

    var data = new FormData(notifyForm);
    fetch(notifyForm.action, {
      method: notifyForm.method,
      body: data,
      headers: {
        'Accept': 'application/json'
      }
    }).then(function(response) {
      if (response.ok) {
        btn.textContent = '✓ Subscribed!';
        btn.style.background = 'var(--forest)';
        notifyForm.reset();
      } else {
        response.json().then(function(data) {
          if (Object.hasOwn(data, 'errors')) {
            btn.textContent = data.errors.map(function(err) { return err.message }).join(', ');
          } else {
            btn.textContent = 'Oops! There was a problem subscribing';
          }
          btn.disabled = false;
        });
      }
    }).catch(function(error) {
      btn.textContent = 'Oops! There was a problem subscribing';
      btn.disabled = false;
    });
  });
}
