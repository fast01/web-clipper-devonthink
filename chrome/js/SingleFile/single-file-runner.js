/*
 * Web Clipper - SingleFile capture runner.
 *
 * Injected as an external script (script[src]) so strict page CSP does not
 * block it. The request payload lives in a non-executable
 * <script type="application/json"> element inserted by the content script.
 *
 * Selection capture follows SingleFile's own implementation: mark the nodes
 * inside the selection AND every ancestor up to <body>, then let the core's
 * `selected` option remove unmarked elements and prune CSS afterwards. This
 * keeps the output small and the styles correct. Previously we captured the
 * full page (all inline CSS kept) and extracted the body subtree ourselves,
 * which produced huge files with broken styles.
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

  var MARK = 'data-single-file-selected-content';
  var marked = [];

  function markNode(node) {
    var element = node.nodeType === 1 ? node : node.parentElement;
    if (element && !element.hasAttribute(MARK)) {
      element.setAttribute(MARK, '');
      marked.push(element);
    }
  }

  // SingleFile's `selected` mode only keeps marked elements. When the user
  // picked a whole element (Highlighter click), all its descendants must be
  // marked as well — otherwise the container survives while its content is
  // hidden and CSS for the whole page is retained.
  function markDescendants(element) {
    if (!element || !element.querySelectorAll) return;
    Array.prototype.forEach.call(element.querySelectorAll('*'), markNode);
  }

  function markSelectedNode(node) {
    markNode(node);
    if (node.nodeType === 1) markDescendants(node);
  }

  // SingleFile's core only keeps a marked element if the whole chain from
  // <body> down to it is marked. Mirror its markSelectedParents().
  function markParents(node) {
    var parent = node.parentElement || (node.parentNode && node.parentNode.host);
    if (parent) {
      markNode(node);
      markParents(parent);
    }
  }

  function unmarkAll() {
    marked.forEach(function (el) {
      el.removeAttribute(MARK);
    });
    marked = [];
  }

  // Port of SingleFile's markSelectedContent() (simplified: element-level
  // marking only, since the vendored core has no text-index support).
  function markSelection() {
    var selection = window.getSelection();
    if (!selection || !selection.rangeCount) {
      return false;
    }
    var found = false;
    for (var r = 0; r < selection.rangeCount; r++) {
      var range = selection.getRangeAt(r);
      if (!range || !range.commonAncestorContainer) {
        continue;
      }
      var walker = document.createTreeWalker(range.commonAncestorContainer);
      var rangeFound = false;
      var finished = false;
      while (!finished) {
        if (
          rangeFound ||
          walker.currentNode === range.startContainer ||
          walker.currentNode === range.endContainer
        ) {
          rangeFound = true;
          if (
            range.startContainer !== range.endContainer ||
            range.startOffset !== range.endOffset
          ) {
            found = true;
            markSelectedNode(walker.currentNode);
          }
          if (
            range.startContainer === range.endContainer &&
            range.startOffset === 0 &&
            range.endOffset === 0 &&
            (walker.currentNode.tagName === 'IMG' ||
              walker.currentNode.tagName === 'VIDEO')
          ) {
            found = true;
            markSelectedNode(walker.currentNode);
          }
        }
        if (found && walker.currentNode === range.startContainer) {
          markParents(walker.currentNode);
        }
        if (walker.currentNode === range.endContainer) {
          finished = true;
        } else {
          walker.nextNode();
        }
      }
      // Mirror SingleFile's end-container handling: when the range ends
      // inside an element, mark the child nodes covered by the range too.
      if (
        found &&
        walker.currentNode === range.endContainer &&
        walker.currentNode.querySelectorAll
      ) {
        var startOffset =
          range.startContainer === range.endContainer ? range.startOffset : 0;
        for (var offset = startOffset; offset < range.endOffset; offset++) {
          var child = range.endContainer.childNodes[offset];
          if (child) {
            markSelectedNode(child);
          }
        }
      }
    }
    return found;
  }

  // Manual selection: the content script already marked the Highlighter
  // element. Extend that mark to its ancestors so the core can reach it.
  function markBuiltIn() {
    var already = document.querySelectorAll('[' + MARK + ']');
    if (!already.length) {
      return false;
    }
    Array.prototype.forEach.call(already, function (el) {
      if (marked.indexOf(el) === -1) {
        marked.push(el);
      }
      markDescendants(el);
      markParents(el);
    });
    return true;
  }

  try {
    if (!window.singlefile || typeof window.singlefile.getPageData !== 'function') {
      send('', 'SingleFile Core not loaded (window.singlefile undefined)');
      return;
    }

    var config = payload.config || {};
    var selected = !!config.selected;
    var ok = false;
    if (selected) {
      if (config.builtInSelected) {
        ok = markBuiltIn();
      }
      // Fall back to the live DOM selection if the stored element has been
      // removed or was never set (e.g. plain text selection in the toolbar).
      if (!ok) {
        ok = markSelection();
      }
      if (!ok) {
        unmarkAll();
        send('', 'No selection');
        return;
      }
    }

    var snapshotConfig = {};
    for (var key in config) {
      snapshotConfig[key] = config[key];
    }
    delete snapshotConfig.builtInSelected;
    snapshotConfig.selected = selected;

    window.singlefile
      .getPageData(snapshotConfig, {
        fetch: function () {
          return fetch.apply(window, arguments);
        },
      })
      .then(function (data) {
        unmarkAll();
        send((data && data.content) || '');
      })
      .catch(function (e) {
        unmarkAll();
        send('', String((e && e.message) || e));
      });
  } catch (e) {
    unmarkAll();
    send('', String((e && e.message) || e));
  }
})();
