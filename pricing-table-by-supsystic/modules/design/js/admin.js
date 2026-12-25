/**
 * The old jQuery UI dialogs of the plugin draw all their buttons the same. When a dialog opens, the first button that
 * does something is marked as the main action (navy); the buttons that only close it (Cancel, Close, No) stay plain.
 * It runs a tick later, after the plugin's own handlers of the same event.
 */
(function ($) {
  'use strict';

  var plain = /^(cancel|close|no|back|not now|maybe later|отмена|закрыть|нет|назад)$/i;

  $(document).on('dialogopen', function (event) {
    var $dialog = $(event.target).closest('.ui-dialog');
    setTimeout(function () {
      var main = false;
      $dialog.find('.ui-dialog-buttonset button').each(function () {
        var $button = $(this),
          isPlain = plain.test($.trim($button.text()));
        $button.toggleClass('pts-dlg-plain', isPlain);
        $button.toggleClass('pts-dlg-main', !isPlain && !main);
        if (!isPlain) {
          main = true;
        }
      });
    }, 0);
  });
})(jQuery);

/**
 * Copy buttons of the plugin pages: [data-pts-copy] puts its text on the clipboard
 * and shows [data-pts-copied] for a moment.
 */
(function () {
  'use strict';

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {});
    }
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'absolute';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
    } catch (e) {}
    document.body.removeChild(area);
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest ? event.target.closest('[data-pts-copy]') : null;
    if (!button) {
      return;
    }
    event.preventDefault();
    copy(button.getAttribute('data-pts-copy'));
    var label = button.querySelector('span'),
      icon = button.querySelector('.fa');
    if (!label || button.classList.contains('is-copied')) {
      return;
    }
    var text = label.textContent;
    button.classList.add('is-copied');
    label.textContent = button.getAttribute('data-pts-copied') || text;
    if (icon) {
      icon.className = 'fa fa-check';
    }
    setTimeout(function () {
      button.classList.remove('is-copied');
      label.textContent = text;
      if (icon) {
        icon.className = 'fa fa-clipboard';
      }
    }, 1600);
  });
})();
