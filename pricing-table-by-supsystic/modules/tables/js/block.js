/**
 * Gutenberg block "Pricing Tables" (pricing-table-by-supsystic/pricing-table), in the shared "Supsystic"
 * category. The table is picked in the block sidebar, or in the placeholder until one is picked. When the editor
 * canvas is an iframe the block shows the table as on the page: the preview REST route renders it and lists the
 * plugin's CSS/JS, which are added to the canvas iframe once (never to the admin screen itself), then the table starts
 * like on the page. The published page gets the table from the plugin's shortcode (render_callback).
 */
(function (wp) {
  if (!wp || !wp.blocks || !wp.element) {
    return;
  }
  var blocks = wp.blocks;
  var element = wp.element;
  var components = wp.components;
  var blockEditor = wp.blockEditor || {};
  var apiFetch = wp.apiFetch;
  var el = element.createElement;
  var useState = element.useState;
  var useEffect = element.useEffect;
  var useRef = element.useRef;
  var data = window.ptsClassicPricingBlockData || {};
  var t = data.i18n || {};
  var tables = data.tables || [];
  var options = tables.length ? [{ label: t.choose, value: '' }].concat(tables) : [{ label: t.none, value: '' }];
  var previews = {};
  var instances = 0;
  // The Supsystic icon (plugins/.claude/fix/shared/builder-blocks-branding.md). draggable=false + pointer-events:none
  // (B073): otherwise dragging the block from the inserter drags the picture itself and inserts a core/image
  var icon = data.icon
    ? el('img', { src: data.icon, alt: '', width: 24, height: 24, draggable: false, style: { width: 24, height: 24, pointerEvents: 'none' } })
    : 'money-alt';

  function links(id) {
    if (!components.ExternalLink || (!data.editUrl && !data.createUrl)) {
      return null;
    }
    var items = [];
    if (id && data.editUrl) {
      items.push(el(components.ExternalLink, { key: 'edit', href: data.editUrl + encodeURIComponent(id) }, t.edit));
    }
    if (data.createUrl) {
      items.push(el(components.ExternalLink, { key: 'create', href: data.createUrl }, t.create));
    }
    return el('div', { className: 'pts-block-links', style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' } }, items);
  }

  function fetchPreview(id) {
    if (!previews[id]) {
      previews[id] = apiFetch({ path: (data.previewPath || '/pricing-table-by-supsystic/v1/preview/') + encodeURIComponent(id) }).catch(function (error) {
        delete previews[id];
        throw error;
      });
    }
    return previews[id];
  }

  // In the canvas: links and forms of a preview must not take the editor away
  function prepareCanvas(doc) {
    if (doc.__ptsPreviewReady) {
      return;
    }
    doc.__ptsPreviewReady = true;
    doc.addEventListener('click', function (event) {
      var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
      if (link && link.closest('.pts-block-preview')) {
        event.preventDefault();
      }
    }, true);
    doc.addEventListener('submit', function (event) {
      if (event.target && event.target.closest && event.target.closest('.pts-block-preview')) {
        event.preventDefault();
      }
    }, true);
  }

  // Each block gets its own copy of the table with its own view id: the same table may be in the post twice
  function ownCopy(response) {
    var table = response.table || {};
    var viewId = String(table.view_id || '');
    var html = String(response.html || '');
    if (!viewId) {
      return { html: html, table: null };
    }
    var newId = viewId + '_b' + ++instances;
    var copy = {};
    Object.keys(table).forEach(function (key) {
      copy[key] = table[key];
    });
    copy.view_id = newId;
    return { html: html.split(viewId).join(newId), table: copy };
  }

  function tableLabel(id) {
    return (tables.filter(function (o) { return o.value === id; })[0] || {}).label || '';
  }

  function Edit(props) {
    var ref = useRef(null);
    var blockProps = blockEditor.useBlockProps ? blockEditor.useBlockProps({ ref: ref }) : { className: props.className, ref: ref };
    var id = props.attributes.tableId || '';
    // null: not known yet; false: no iframe canvas here (picker only); true: preview
    var canvasState = useState(null);
    var canvas = canvasState[0];
    var viewState = useState({ status: 'idle', html: '', table: null });
    var view = viewState[0];
    var setView = viewState[1];

    useEffect(function () {
      var doc = ref.current && ref.current.ownerDocument;
      canvasState[1](!!(doc && doc !== window.document && apiFetch && window.ptsBuilderPreview));
    }, []);

    useEffect(function () {
      if (!id || canvas !== true) {
        return;
      }
      var alive = true;
      var doc = ref.current.ownerDocument;
      prepareCanvas(doc);
      setView({ status: 'loading', html: '', table: null });
      fetchPreview(id)
        .then(function (response) {
          return window.ptsBuilderPreview.loadAssets(doc, response.assets || '').then(function () {
            return response;
          });
        })
        .then(function (response) {
          if (alive) {
            var copy = ownCopy(response);
            setView({ status: copy.table ? 'ready' : 'error', html: copy.html, table: copy.table });
          }
        })
        .catch(function () {
          if (alive) {
            setView({ status: 'error', html: '', table: null });
          }
        });
      return function () {
        alive = false;
      };
    }, [id, canvas]);

    // The table's markup is in the canvas: start it like the page does
    useEffect(function () {
      if (view.status === 'ready' && view.table && ref.current) {
        window.ptsBuilderPreview.initTable(ref.current.ownerDocument, view.table);
      }
    }, [view]);

    function select(label) {
      return el(components.SelectControl, {
        label: label,
        value: id,
        options: options,
        onChange: function (value) {
          props.setAttributes({ tableId: value });
        },
      });
    }

    var inspector = blockEditor.InspectorControls
      ? el(blockEditor.InspectorControls, {}, el(components.PanelBody, { title: t.panel, initialOpen: true }, select(t.select), links(id)))
      : null;

    function placeholder(instructions, withSelect) {
      return el(
        'div',
        blockProps,
        inspector,
        el(
          components.Placeholder,
          { icon: icon, label: t.title, instructions: instructions },
          withSelect ? select(t.select) : null,
          // Nothing picked yet: the Create link right in the placeholder
          id ? null : links('')
        )
      );
    }

    if (!id) {
      return placeholder(tables.length ? t.pick : t.empty, tables.length > 0);
    }
    if (canvas === false) {
      return placeholder(String(t.selected || '%s').replace('%s', tableLabel(id) || '#' + id), true);
    }
    if (view.status === 'error') {
      return placeholder(t.error, true);
    }
    if (view.status !== 'ready') {
      return el('div', blockProps, inspector, el(components.Spinner, {}));
    }
    return el(
      'div',
      blockProps,
      inspector,
      el(
        'div',
        { className: 'pts-block-preview', style: { position: 'relative' } },
        el('div', { className: 'pts-block-preview__table', dangerouslySetInnerHTML: { __html: view.html } }),
        // Until the block is selected a click selects it, then the table works (hover, toggles, tooltips)
        props.isSelected
          ? null
          : el('div', { className: 'pts-block-preview__cover', style: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, cursor: 'pointer' } })
      )
    );
  }

  blocks.registerBlockType('pricing-table-by-supsystic/pricing-table', {
    apiVersion: 3,
    // In the shared "Supsystic" category, so the title has no "by Supsystic"
    title: t.title || 'Pricing Tables',
    description: t.description,
    icon: icon,
    category: 'supsystic',
    keywords: ['pricing table', 'pricing tables', 'price table', 'pricing', 'supsystic'],
    attributes: {
      tableId: { type: 'string', default: '' },
    },
    supports: { html: false },
    edit: Edit,
    save: function () {
      return null;
    },
  });

  // The Supsystic icon on the shared category (every Supsystic plugin may set it; the same icon)
  if (blocks.updateCategory && data.icon) {
    blocks.updateCategory('supsystic', { icon: icon });
  }
})(window.wp);
