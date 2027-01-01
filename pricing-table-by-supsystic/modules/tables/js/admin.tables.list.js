jQuery(document).ready(function () {
  var tblId = 'ptsPagesTbl';
  // The list of tables (not the export list, which shares this script) gets the shortcode and the row actions
  var ptsNarrow = jQuery(window).width() < 600;
  var isTablesList = jQuery('#ptsPagesRemoveGroupBtn').length > 0,
    colNames = [toeLangPts('ID'), toeLangPts('Label'), toeLangPts('Date Created')],
    // ID, the name and the date sort the list on the server, as the list of Photo Gallery (a click changes the order;
    // the newest tables first by default; ID and date start new to old)
    colModel = [
      { name: 'id', index: 'id', searchoptions: { sopt: ['eq'] }, width: '50', align: 'center', firstsortorder: 'desc' },
      { name: 'label', index: 'label', searchoptions: { sopt: ['eq'] }, align: 'center' },
      { name: 'date_created', index: 'date_created', searchoptions: { sopt: ['eq'] }, align: 'center', firstsortorder: 'desc' },
    ];
  if (isTablesList) {
    colNames.splice(2, 0, toeLangPts('Shortcode / PHP'));
    colModel.splice(2, 0, { name: 'pts_shortcode', index: 'pts_shortcode', sortable: false, search: false, align: 'center', formatter: ptsListShortcodeCell });
    // the live picture of every table right before its name, as the thumbnail of Photo Gallery (loaded when its row
    // is in view)
    if (typeof ptsThumbUrl !== 'undefined' && ptsThumbUrl) {
      colNames.splice(1, 0, toeLangPts('Preview'));
      colModel.splice(1, 0, { name: 'pts_preview', index: 'pts_preview', sortable: false, search: false, width: '196', fixed: true, align: 'center', formatter: ptsListThumbCell });
    }
    colNames.push(toeLangPts('Actions'));
    // on a phone the smaller buttons (admin.css) leave the name of the table more room
    colModel.push({ name: 'pts_actions', index: 'pts_actions', sortable: false, search: false, width: ptsNarrow ? '66' : '88', fixed: true, align: 'center', formatter: ptsListActionsCell });
  }
  jQuery('#' + tblId).jqGrid({
    url: ptsTblDataUrl,
    datatype: 'json',
    autowidth: true,
    shrinkToFit: true,
    colNames: colNames,
    colModel: colModel,
    // Clicks on the shortcode and the row actions do not select the row
    beforeSelectRow: function (rowid, e) {
      return !(e && e.target && jQuery(e.target).closest('.pts-row-actions, .pts-code').length);
    },
    postData: {
      search: {
        text_like: jQuery('#' + tblId + 'SearchTxt').val(),
      },
    },
    rowNum: 10,
    rowList: [10, 20, 50, 100],
    pager: '#' + tblId + 'Nav',
    sortname: 'date_created',
    viewrecords: true,
    sortorder: 'desc',
    jsonReader: { repeatitems: false, id: '0' },
    caption: toeLangPts('Current Table'),
    height: '100%',
    emptyrecords: '', //toeLangPts('You have no Tables for now.')
    multiselect: true,
    multiselectWidth: ptsNarrow ? 36 : 44,
    onSelectRow: function (rowid, e) {
      var tblId = jQuery(this).attr('id'),
        selectedRowIds = jQuery('#' + tblId).jqGrid('getGridParam', 'selarrrow'),
        totalRows = jQuery('#' + tblId).getGridParam('reccount'),
        totalRowsSelected = selectedRowIds.length;
      if (totalRowsSelected) {
        jQuery('#ptsPagesRemoveGroupBtn').removeAttr('disabled');
        if (totalRowsSelected == totalRows) {
          jQuery('#cb_' + tblId).prop('indeterminate', false);
          jQuery('#cb_' + tblId).attr('checked', 'checked');
        } else {
          jQuery('#cb_' + tblId).prop('indeterminate', true);
        }
      } else {
        jQuery('#ptsPagesRemoveGroupBtn').attr('disabled', 'disabled');
        jQuery('#cb_' + tblId).prop('indeterminate', false);
        jQuery('#cb_' + tblId).removeAttr('checked');
      }
    },
    gridComplete: function (a, b, c) {
      var tblId = jQuery(this).attr('id');
      jQuery('#ptsPagesRemoveGroupBtn').attr('disabled', 'disabled');
      jQuery('#cb_' + tblId).prop('indeterminate', false);
      jQuery('#cb_' + tblId).removeAttr('checked');
    },
    loadComplete: function () {
      var tblId = jQuery(this).attr('id');
      ptsListSortIcons(this);
      ptsListPager(this);
      ptsListThumbs(this);
      if (this.p.reccount === 0) {
        jQuery(this).hide();
        jQuery('#' + tblId + 'Nav_right').hide();
        jQuery('#' + tblId + 'EmptyMsg').show();
      } else {
        jQuery(this).show();
        jQuery('#' + tblId + 'EmptyMsg').hide();
      }
    },
  });
  // The grid follows the width of its card; on small screens the list keeps the label and the actions
  var ptsFitGrid = function () {
    var $grid = jQuery('#' + tblId),
      width = $grid.closest('#containerWrapper, .supsystic-imex-page').width();
    if (!width || !$grid.length || !$grid[0].grid) {
      return;
    }
    // The date goes first, so the shortcode keeps room for its whole text; on phones the label and the actions stay
    $grid.jqGrid(width < (isTablesList ? 1100 : 600) ? 'hideCol' : 'showCol', 'date_created');
    if (isTablesList) {
      $grid.jqGrid(width < 600 ? 'hideCol' : 'showCol', 'pts_shortcode');
    }
    // The pictures go before the shortcode: the label keeps its room on small screens
    if (isTablesList && $grid.jqGrid('getColProp', 'pts_preview').name) {
      $grid.jqGrid(width < 760 ? 'hideCol' : 'showCol', 'pts_preview');
    }
    // On a phone the name of the table needs the room of the ID column
    $grid.jqGrid(width < 360 ? 'hideCol' : 'showCol', 'id');
    $grid.jqGrid('setGridWidth', width, true);
  };
  var ptsFitTimer = null;
  jQuery(window).on('resize', function () {
    clearTimeout(ptsFitTimer);
    ptsFitTimer = setTimeout(ptsFitGrid, 150);
  });
  setTimeout(ptsFitGrid, 0);
  // The pages of the list, as in Photo Gallery: the bar over the list and the one under it turn the pages of the grid
  // (the pager of jqGrid itself stays hidden)
  var $listBox = jQuery('#' + tblId).closest('#containerWrapper, .supsystic-imex-page');
  $listBox.on('click', '[data-pts-pager] .pts-page-btn, [data-pts-pager] .pts-page-number', function () {
    var $grid = jQuery('#' + tblId),
      p = $grid[0].p,
      last = Math.max(1, parseInt(p.lastpage, 10) || 1),
      page = parseInt(p.page, 10) || 1,
      to = jQuery(this).attr('data-pts-page');
    to = to === 'prev' ? page - 1 : to === 'next' ? page + 1 : parseInt(to, 10) || 1;
    to = Math.min(Math.max(to, 1), last);
    // a page chosen under the list: back to the top of the list
    if (jQuery(this).closest('.pts-list-bar--bottom').length) {
      var top = $listBox.offset().top - 110;
      if (window.scrollY > top) {
        window.scrollTo({ top: top, behavior: 'smooth' });
      }
    }
    if (to !== page) {
      $grid.jqGrid('setGridParam', { page: to }).trigger('reloadGrid');
    }
  });
  $listBox.on('change', '[data-pts-pager] .pts-per-page', function () {
    var rows = parseInt(jQuery(this).val(), 10) || 10;
    jQuery('#' + tblId).jqGrid('setGridParam', { rowNum: rows, page: 1 }).trigger('reloadGrid');
  });
  // The buttons of the bar under the list run the ones of the bar over it, and are on and off with them
  $listBox.on('click', '[data-pts-proxy]', function () {
    jQuery(jQuery(this).attr('data-pts-proxy')).trigger('click');
    return false;
  });
  $listBox.find('[data-pts-proxy]').each(function () {
    var proxy = this,
      target = jQuery(jQuery(proxy).attr('data-pts-proxy')).get(0);
    if (!target || !window.MutationObserver) {
      return;
    }
    var sync = function () {
      proxy.disabled = target.disabled || target.hasAttribute('disabled');
    };
    new MutationObserver(sync).observe(target, { attributes: true, attributeFilter: ['disabled'] });
    sync();
  });
  // A new search starts at its first page; an emptied field shows all the tables again
  // (a short pause while the name is typed, so one search goes for the whole word)
  var ptsLastSearch = jQuery.trim(jQuery('#' + tblId + 'SearchTxt').val() || ''),
    ptsSearchTimer = null;
  jQuery('#' + tblId + 'SearchTxt').on('keyup input', function () {
    var field = this;
    clearTimeout(ptsSearchTimer);
    ptsSearchTimer = setTimeout(function () {
      var searchVal = jQuery.trim(jQuery(field).val());
      if (searchVal === ptsLastSearch) {
        return;
      }
      ptsLastSearch = searchVal;
      jQuery('#' + tblId).jqGrid('setGridParam', { page: 1 });
      ptsGridDoListSearch(
        {
          text_like: searchVal,
        },
        tblId
      );
    }, 300);
  });

  jQuery('#' + tblId + 'EmptyMsg').insertAfter(jQuery('#' + tblId + '').parent());
  jQuery('#' + tblId + '').jqGrid('navGrid', '#' + tblId + 'Nav', { edit: false, add: false, del: false });
  jQuery('#cb_' + tblId + '').change(function () {
    jQuery(this).attr('checked') ? jQuery('#ptsPagesRemoveGroupBtn').removeAttr('disabled') : jQuery('#ptsPagesRemoveGroupBtn').attr('disabled', 'disabled');
  });
  // Row actions: copy the shortcode, delete one table
  // The shortcode and the PHP code: the button copies it, a click on the code selects all of it
  jQuery('#' + tblId).on('click', '.pts-code-copy', function () {
    var $btn = jQuery(this);
    ptsListCopyText($btn.attr('data-code'));
    $btn.addClass('is-done').find('.fa').removeClass('fa-clipboard').addClass('fa-check');
    setTimeout(function () {
      $btn.removeClass('is-done').find('.fa').removeClass('fa-check').addClass('fa-clipboard');
    }, 1400);
    return false;
  });
  jQuery('#' + tblId).on('click focus', '.pts-code code', function () {
    var sel = window.getSelection ? window.getSelection() : null;
    if (!sel || !document.createRange) {
      return;
    }
    var range = document.createRange();
    range.selectNodeContents(this);
    sel.removeAllRanges();
    sel.addRange(range);
  });
  jQuery('#' + tblId).on('click', '.pts-act-copy', function () {
    var $btn = jQuery(this),
      code = $btn.attr('data-code');
    ptsListCopyText(code);
    $btn.addClass('is-done').find('.fa').removeClass('fa-clipboard').addClass('fa-check');
    setTimeout(function () {
      $btn.removeClass('is-done').find('.fa').removeClass('fa-check').addClass('fa-clipboard');
    }, 1400);
    return false;
  });
  jQuery('#' + tblId).on('click', '.pts-act-delete', function () {
    var id = jQuery(this).attr('data-id'),
      label = jQuery(this).attr('data-label');
    if (confirm(toeLangPts('Delete the table "%s"? This cannot be undone.').replace('%s', label))) {
      jQuery.sendFormPts({
        btn: this,
        data: { mod: 'tables', action: 'removeGroup', pts_nonce: PTS_NONCE['pts_nonce'], listIds: [id] },
        onSuccess: function (res) {
          if (!res.error) {
            jQuery('#ptsPagesTbl').trigger('reloadGrid');
          }
        },
      });
    }
    return false;
  });
  jQuery('#ptsPagesRemoveGroupBtn').click(function () {
    var selectedRowIds = jQuery('#ptsPagesTbl').jqGrid('getGridParam', 'selarrrow'),
      listIds = [];
    for (var i in selectedRowIds) {
      var rowData = jQuery('#ptsPagesTbl').jqGrid('getRowData', selectedRowIds[i]);
      listIds.push(rowData.id);
    }
    var popupLabel = '';
    if (listIds.length == 1) {
      // In table label cell there can be some additional links
      var labelCellData = ptsGetGridColDataById(listIds[0], 'label', 'ptsPagesTbl');
      popupLabel = jQuery(labelCellData).text();
    }
    var confirmMsg = listIds.length > 1 ? toeLangPts('Delete %d tables? This cannot be undone.').replace('%d', listIds.length) : toeLangPts('Delete the table "%s"? This cannot be undone.').replace('%s', popupLabel);
    if (confirm(confirmMsg)) {
      jQuery.sendFormPts({
        btn: this,
        data: { mod: 'tables', action: 'removeGroup', pts_nonce: PTS_NONCE['pts_nonce'], listIds: listIds },
        onSuccess: function (res) {
          if (!res.error) {
            jQuery('#ptsPagesTbl').trigger('reloadGrid');
          }
        },
      });
    }
    return false;
  });
});

// The sort marks of the head, as in Photo Gallery: two arrows on every column that sorts, one arrow on the column
// the list is sorted by (up: A to Z, old to new; down: the other way)
function ptsListSortIcons(grid) {
  var p = grid.p,
    $head = jQuery(grid).closest('.ui-jqgrid').find('.ui-jqgrid-htable');
  jQuery.each(p.colModel, function (i, col) {
    if (col.sortable === false || !col.index || col.name === 'cb' || col.name === 'rn') {
      return;
    }
    var $div = $head.find('#jqgh_' + grid.id + '_' + col.name);
    if (!$div.length) {
      return;
    }
    var $icon = $div.find('.pts-sort-icon');
    if (!$icon.length) {
      $icon = jQuery('<i class="fa fa-sort pts-sort-icon" aria-hidden="true"></i>').appendTo($div);
    }
    var on = p.sortname === col.index;
    $div.closest('th').toggleClass('pts-sort-active', on).attr('aria-sort', on ? (p.sortorder === 'asc' ? 'ascending' : 'descending') : 'none');
    $icon.removeClass('fa-sort fa-sort-asc fa-sort-desc').addClass(on ? (p.sortorder === 'asc' ? 'fa-sort-asc' : 'fa-sort-desc') : 'fa-sort');
  });
}
// The bars of pages over and under the list (as in Photo Gallery): "1–10 / 37", the first and the last page and the
// ones around the current page with a gap for the rest, the arrows and how many tables a page shows. The bar under the
// list shows when the page is long.
function ptsListPager(grid) {
  var p = grid.p,
    $box = jQuery(grid).closest('#containerWrapper, .supsystic-imex-page'),
    total = parseInt(p.records, 10) || 0,
    perPage = parseInt(p.rowNum, 10) || 10,
    last = Math.max(1, Math.ceil(total / perPage)),
    page = Math.min(Math.max(parseInt(p.page, 10) || 1, 1), last),
    from = total ? (page - 1) * perPage + 1 : 0,
    to = Math.min(page * perPage, total),
    pages = [];
  for (var n = 1; n <= last; n++) {
    if (last <= 9 || n === 1 || n === last || Math.abs(n - page) <= 2) {
      pages.push(n);
    } else if (pages[pages.length - 1] !== 0) {
      pages.push(0);
    }
  }
  $box.find('[data-pts-pager]').each(function () {
    var $pager = jQuery(this),
      $numbers = $pager.find('.pts-page-numbers').empty();
    $pager.prop('hidden', total === 0);
    $pager.find('.pts-pager-info').text(from + '–' + to + ' / ' + total);
    pages.forEach(function (num) {
      if (!num) {
        jQuery('<span class="pts-page-gap" aria-hidden="true">…</span>').appendTo($numbers);
        return;
      }
      jQuery('<button type="button" class="pts-page-number"></button>')
        .text(num)
        .attr('data-pts-page', num)
        .toggleClass('pts-page-active', num === page)
        .attr('aria-current', num === page ? 'page' : null)
        .appendTo($numbers);
    });
    $pager.find('[data-pts-page="prev"]').prop('disabled', page <= 1);
    $pager.find('[data-pts-page="next"]').prop('disabled', page >= last);
    $pager.find('.pts-per-page').val(String(perPage));
  });
  $box.find('.pts-list-bar--bottom').prop('hidden', to - from < 5);
}
// The shortcode and the PHP code of a table, one under the other, each with its copy button (as in Photo Gallery)
function ptsListShortcodeCell(cellValue, options, row) {
  var code = '[supsystic-price-table id=' + parseInt(row.id, 10) + ']',
    php = "<?php echo do_shortcode('" + code + "'); ?>",
    esc = function (str) {
      return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    },
    line = function (text, title, cls) {
      return (
        '<span class="pts-code' + cls + '"><code tabindex="0" title="' + esc(text) + '">' + esc(text) + '</code>' +
        '<button type="button" class="pts-code-copy" data-code="' + esc(text) + '" title="' + esc(title) + '" aria-label="' + esc(title) + '"><i class="fa fa-clipboard" aria-hidden="true"></i></button></span>'
      );
    };
  return '<span class="pts-codes">' + line(code, toeLangPts('Copy shortcode'), '') + line(php, toeLangPts('Copy PHP code'), ' is-php') + '</span>';
}
function ptsListActionsCell(cellValue, options, row) {
  var id = parseInt(row.id, 10),
    $label = jQuery('<div>' + (row.label || '') + '</div>'),
    editUrl = $label.find('a').attr('href') || '',
    label = jQuery.trim($label.text()),
    code = '[supsystic-price-table id=' + id + ']',
    esc = function (str) {
      return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };
  return (
    '<span class="pts-row-actions">' +
    (editUrl ? '<a class="button pts-act-edit" href="' + esc(editUrl) + '" title="' + esc(toeLangPts('Edit')) + '" aria-label="' + esc(toeLangPts('Edit')) + '"><i class="fa fa-pencil" aria-hidden="true"></i></a>' : '') +
    '<button type="button" class="button pts-act-delete pts-act-danger" data-id="' + id + '" data-label="' + esc(label) + '" title="' + esc(toeLangPts('Delete')) + '" aria-label="' + esc(toeLangPts('Delete')) + '"><i class="fa fa-trash-o" aria-hidden="true"></i></button>' +
    '</span>'
  );
}
function ptsListCopyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).catch(function () {});
    return;
  }
  var $tmp = jQuery('<textarea readonly style="position:absolute;left:-9999px;"></textarea>').val(text).appendTo('body');
  $tmp.get(0).select();
  try {
    document.execCommand('copy');
  } catch (e) {}
  $tmp.remove();
}

// The live picture of a table (1.16.0): the table itself in a small iframe (tablesPts::renderThumbPage prints it alone
// for a user who may manage the tables), loaded when its row comes into view, three at a time, scaled so the whole
// table fits the frame. The iframe is only a picture: no focus, hidden from screen readers, clicks do not reach it.
function ptsListThumbCell(cellValue, options, row) {
  var id = parseInt(row.id, 10);
  if (!id || typeof ptsThumbUrl === 'undefined' || !ptsThumbUrl) {
    return '';
  }
  var src = String(ptsThumbUrl).replace('__ID__', String(id)).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return '<span class="ptsThumb" aria-hidden="true"><span class="ptsThumbPh"><i></i><i></i><i></i></span><span class="ptsThumbLive" data-src="' + src + '"></span></span>';
}
var ptsThumbQueue = [],
  ptsThumbRunning = 0,
  // the pictures loading now: { box, finish }
  ptsThumbActive = [];
function ptsThumbFit(box, frame) {
  try {
    var doc = frame.contentDocument,
      shell = doc && doc.querySelector('.ptsThumbBox');
    if (!shell) {
      return false;
    }
    // the table as visitors see it: its container (or the whole block of an older table)
    var block = shell.querySelector('.ptsBlock'),
      card = (block && (block.querySelector('.ptsContainer') || block)) || shell.querySelector('.ptsTableFrontedShell');
    if (!card) {
      return false;
    }
    var r = card.getBoundingClientRect();
    if (!r.width || !r.height) {
      return false;
    }
    // a table with nothing to see keeps the stand-in
    if (!(card.innerText || '').trim() && !card.querySelector('img, svg, video, iframe, i, button')) {
      return false;
    }
    var bw = box.clientWidth,
      bh = box.clientHeight,
      pad = 8,
      s = Math.min((bw - pad * 2) / r.width, (bh - pad * 2) / r.height, 1),
      x = (bw - r.width * s) / 2 - r.left * s,
      y = (bh - r.height * s) / 2 - r.top * s;
    frame.style.transform = 'translate(' + x + 'px, ' + y + 'px) scale(' + s + ')';
    return true;
  } catch (e) {
    return false;
  }
}
function ptsThumbNext() {
  // A new sort, page or search draws new rows: the pictures of the rows that are gone leave the queue, and those
  // still loading give their place at once (their frame is out of the page and would hold it until the time-out)
  ptsThumbQueue = ptsThumbQueue.filter(function (b) {
    return b.isConnected;
  });
  ptsThumbActive.slice().forEach(function (a) {
    if (!a.box.isConnected) {
      a.finish();
    }
  });
  while (ptsThumbRunning < 3 && ptsThumbQueue.length) {
    (function (box) {
      ptsThumbRunning++;
      var frame = document.createElement('iframe'),
        done = false,
        entry = { box: box },
        finish = function () {
          if (done) {
            return;
          }
          done = true;
          ptsThumbRunning--;
          ptsThumbActive = ptsThumbActive.filter(function (a) {
            return a !== entry;
          });
          ptsThumbNext();
        };
      entry.finish = finish;
      ptsThumbActive.push(entry);
      frame.setAttribute('tabindex', '-1');
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('scrolling', 'no');
      frame.setAttribute('title', '');
      frame.addEventListener('load', function () {
        // the table's own scripts draw it (switch, rows lined up): give them a moment, then fit; fonts, pictures and
        // scripts may still change its size later: fit again when the page changes
        var refit = function () {
          box.classList.toggle('ptsReady', ptsThumbFit(box, frame));
        };
        setTimeout(function () {
          refit();
          finish();
          try {
            var win = frame.contentWindow,
              doc = frame.contentDocument;
            if (win && win.ResizeObserver && doc && doc.body) {
              var t = null,
                ro = new win.ResizeObserver(function () {
                  clearTimeout(t);
                  t = setTimeout(refit, 120);
                });
              ro.observe(doc.body);
            }
            if (doc && doc.fonts && doc.fonts.ready) {
              doc.fonts.ready.then(refit);
            }
          } catch (e) {}
          setTimeout(refit, 2500);
        }, 900);
      });
      setTimeout(finish, 15000);
      frame.src = box.getAttribute('data-src');
      box.appendChild(frame);
    })(ptsThumbQueue.shift());
  }
}
function ptsListThumbs(grid) {
  var boxes = [].slice.call(grid.querySelectorAll('.ptsThumbLive[data-src]'));
  if (!boxes.length) {
    return;
  }
  var take = function (box) {
    if (box.getAttribute('data-queued')) {
      return;
    }
    box.setAttribute('data-queued', '1');
    ptsThumbQueue.push(box);
    ptsThumbNext();
  };
  if (!('IntersectionObserver' in window)) {
    boxes.forEach(take);
    return;
  }
  var io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          io.unobserve(en.target);
          take(en.target);
        }
      });
    },
    { rootMargin: '200px' }
  );
  boxes.forEach(function (b) {
    io.observe(b);
  });
}
// a new window size changes the pictures' frames: fit again
jQuery(window).on('resize', function () {
  clearTimeout(window.ptsThumbResize);
  window.ptsThumbResize = setTimeout(function () {
    [].forEach.call(document.querySelectorAll('.ptsThumbLive.ptsReady iframe'), function (f) {
      ptsThumbFit(f.parentNode, f);
    });
  }, 160);
});
