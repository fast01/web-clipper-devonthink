/*
 * Web Clipper - SingleFile capture runner.
 *
 * This file is injected as an external script (script[src]) instead of an
 * inline script so pages with a strict Content-Security-Policy do not block
 * it. The request payload lives in a non-executable <script type="application/json">
 * element that the content script inserts next to this runner.
 */
(function () {
  'use strict';

  var REQUEST_ID = 'web-clipper-singlefile-request';
  var requestEl = document.getElementById(REQUEST_ID);
  if (!requestEl) {
    return;
  }

  var payload;
  try {
    payload = JSON.parse(requestEl.textContent || '{}');
  } catch (e) {
    return;
  }

  var eventName = payload.eventName || 'web-clipper-singlefile-result';
  var send = function (content, error) {
    document.dispatchEvent(
      new CustomEvent(eventName, {
        detail: { id: payload.id, content: content || '', error: error },
      })
    );
  };

  try {
    if (!window.singlefile || typeof window.singlefile.getPageData !== 'function') {
      send('', 'SingleFile Core not loaded (window.singlefile undefined)');
      return;
    }

    var config = payload.config || {};
    if (config.selected) {
      var selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) {
        send('', 'No selection');
        return;
      }
      var range = selection.getRangeAt(0);
      var root = range.commonAncestorContainer;
      if (root.nodeType === 3) {
        root = root.parentElement;
      }
      // SingleFile keeps elements marked with this attribute and drops the rest.
      if (root && root.setAttribute) {
        root.setAttribute('data-single-file-selected-content', '');
      }
    }

    window.singlefile
      .getPageData(config, {
        fetch: function () {
          return fetch.apply(window, arguments);
        },
      })
      .then(function (data) {
        send(data && data.content);
      })
      .catch(function (e) {
        send('', String((e && e.message) || e));
      });
  } catch (e) {
    send('', String((e && e.message) || e));
  }
})();
