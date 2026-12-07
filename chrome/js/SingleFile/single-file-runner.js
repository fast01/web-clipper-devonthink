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

  // Build a stable CSS path so the same element can be found in the
  // SingleFile snapshot (which is a clone of the live document).
  function elementPath(el) {
    var parts = [];
    while (el && el.nodeType === 1) {
      var parent = el.parentElement;
      var index = parent ? Array.prototype.indexOf.call(parent.children, el) : 0;
      parts.unshift(el.tagName.toLowerCase() + ':nth-child(' + (index + 1) + ')');
      el = parent;
    }
    return parts.join(' > ');
  }

  // SingleFile's `selected` mode expects a very specific marking chain in the
  // cloned DOM and easily yields an empty document. Instead, capture the full
  // snapshot (resources already inlined), then extract the selected subtree
  // from that snapshot and keep the snapshot head with all inlined styles.
  function getSelectionPaths() {
    var selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return null;
    }
    var range = selection.getRangeAt(0);
    var root = range.commonAncestorContainer;
    if (root.nodeType === 3) {
      root = root.parentElement;
    }
    if (
      root &&
      root.nodeType === 1 &&
      root !== document.body &&
      root !== document.documentElement
    ) {
      return [elementPath(root)];
    }
    var paths = [];
    Array.prototype.forEach.call(document.body.children, function (child) {
      if (range.intersectsNode(child)) {
        paths.push(elementPath(child));
      }
    });
    return paths.length ? paths : null;
  }

  function extractSelection(content, paths) {
    var parsed = new DOMParser().parseFromString(content, 'text/html');
    var head = parsed.head ? parsed.head.innerHTML : '';
    var pieces = [];
    paths.forEach(function (path) {
      var el = parsed.querySelector(path);
      if (el) {
        pieces.push(el.outerHTML);
      }
    });
    if (!pieces.length) {
      return content;
    }
    return (
      '<!DOCTYPE html><html><head><meta charset="utf-8">' +
      head +
      '</head><body>' +
      pieces.join('\n') +
      '</body></html>'
    );
  }

  try {
    if (!window.singlefile || typeof window.singlefile.getPageData !== 'function') {
      send('', 'SingleFile Core not loaded (window.singlefile undefined)');
      return;
    }

    var config = payload.config || {};
    // Manual selection marks the real element with SingleFile's own
    // data-single-file-selected-content attribute and uses its built-in
    // selected mode. The toolbar selection tool falls back to CSS paths.
    var builtInSelected = !!config.builtInSelected;
    var paths = config.selected && !builtInSelected ? getSelectionPaths() : null;
    if (config.selected && !builtInSelected && !paths) {
      send('', 'No selection');
      return;
    }
    var snapshotConfig = {};
    for (var key in config) {
      snapshotConfig[key] = config[key];
    }
    delete snapshotConfig.builtInSelected;
    snapshotConfig.selected = builtInSelected;

    window.singlefile
      .getPageData(snapshotConfig, {
        fetch: function () {
          return fetch.apply(window, arguments);
        },
      })
      .then(function (data) {
        var content = (data && data.content) || '';
        if (paths) {
          content = extractSelection(content, paths);
        }
        send(content);
      })
      .catch(function (e) {
        send('', String((e && e.message) || e));
      });
  } catch (e) {
    send('', String((e && e.message) || e));
  }
})();
