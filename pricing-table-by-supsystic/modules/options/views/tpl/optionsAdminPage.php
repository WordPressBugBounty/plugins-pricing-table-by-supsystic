<?php
/*
 * The frame of every page of the plugin, in the look of Photo Gallery 1.25.0 and of the builder: a light top bar with
 * the name of the page and the light / dark switch, the sections as a white rail with thin line icons, white content,
 * a quiet footer. The light or dark look is one choice for the pages and the builder (localStorage ptsBuilderTheme),
 * set before the page is drawn so it does not flash.
 */
// The thin line icons of the rail, by tab; a tab of an add-on without one keeps its Font Awesome icon
$ptsRailIcons = [
  'overview' => '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"/><path d="M12 11v5M12 7.6v.1"/>',
  'tables_add_new' => '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"/><path d="M12 8v8M8 12h8"/>',
  'tables' => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16M3 9h18"/>',
  'tables_import_export' => '<path d="M8 20V8M4 12l4-4 4 4M16 4v12M12 12l4 4 4-4"/>',
  'settings' => '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  'license' => '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M14.5 10h4M14.5 13.5h3"/>',
];
?>
<div class="wrap pts-wrap">
    <div class="supsystic-plugin" data-pts-theme="light">
        <script>(function (r) { var t = 'light'; try { t = window.localStorage.getItem('ptsBuilderTheme') === 'dark' ? 'dark' : 'light'; } catch (e) {} r.setAttribute('data-pts-theme', t); document.documentElement.classList.toggle('pts-ui-dark', t === 'dark'); })(document.currentScript.parentNode);</script>
		<?php echo $this->breadcrumbs; ?>
        <button type="button" class="pts-ui-theme" data-pts-ui-theme data-light="<?php esc_attr_e('Light look', 'pricing-table-by-supsystic'); ?>" data-dark="<?php esc_attr_e('Dark look', 'pricing-table-by-supsystic'); ?>">
            <svg class="pts-ui-theme-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 119.5 4a6.5 6.5 0 0010.5 10.5z"/></svg>
            <svg class="pts-ui-theme-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
        </button>
        <script>
        (function (button) {
            // into the top bar of the page, after the name of the page
            var bar = button.parentNode.querySelector('.supsystic-breadcrumbs');
            if (bar) { bar.appendChild(button); }
            var KEY = 'ptsBuilderTheme';
            function label(t) {
                var text = t === 'dark' ? button.getAttribute('data-light') : button.getAttribute('data-dark');
                button.title = text;
                button.setAttribute('aria-label', text);
            }
            /* One choice for the pages and the builder: the builder stores the same key. A part of the page with its own
               light and dark (data-pts-follow-theme) follows the event "pts-theme". */
            window.ptsUiTheme = window.ptsUiTheme || {
                get: function () { try { return window.localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'; } catch (e) { return 'light'; } },
                set: function (t, quiet) {
                    t = t === 'dark' ? 'dark' : 'light';
                    try { window.localStorage.setItem(KEY, t); } catch (e) {}
                    document.documentElement.classList.toggle('pts-ui-dark', t === 'dark');
                    [].forEach.call(document.querySelectorAll('.supsystic-plugin, [data-pts-follow-theme]'), function (el) {
                        el.setAttribute(el.classList.contains('supsystic-plugin') ? 'data-pts-theme' : 'data-theme', t);
                    });
                    [].forEach.call(document.querySelectorAll('[data-pts-ui-theme]'), function (b) { b.dispatchEvent(new CustomEvent('pts-label', { detail: t })); });
                    if (!quiet) { document.dispatchEvent(new CustomEvent('pts-theme', { detail: t })); }
                }
            };
            label(window.ptsUiTheme.get());
            button.addEventListener('pts-label', function (e) { label(e.detail); });
            button.addEventListener('click', function () { window.ptsUiTheme.set(window.ptsUiTheme.get() === 'dark' ? 'light' : 'dark'); });
            [].forEach.call(document.querySelectorAll('[data-pts-follow-theme]'), function (el) { el.setAttribute('data-theme', window.ptsUiTheme.get()); });
            // the look was changed in another tab of the admin (a page or the builder)
            window.addEventListener('storage', function (e) { if (e.key === KEY) { window.ptsUiTheme.set(e.newValue, false); } });
        })(document.currentScript.previousElementSibling);
        </script>
        <section class="supsystic-content">
            <nav class="supsystic-navigation <?php dispatcherPts::doAction('adminMainNavClassAdd'); ?>">
                <ul>
					<?php foreach ($this->tabs as $tabKey => $tab) { ?>
						<?php if (isset($tab['hidden']) && $tab['hidden']) {
        continue;
      } ?>
						<li class="<?php echo $this->activeTab == $tabKey || in_array($tabKey, $this->activeParentTabs) ? 'active' : ''; ?>">
							<a href="<?php echo $tab['url']; ?>">
								<?php if (isset($ptsRailIcons[$tabKey])) { ?>
									<svg class="pts-nav-i" viewBox="0 0 24 24" aria-hidden="true"><?php echo $ptsRailIcons[$tabKey]; ?></svg>
								<?php } elseif (isset($tab['fa_icon'])) { ?>
									<i class="fa <?php echo $tab['fa_icon']; ?>"></i>
								<?php } elseif (isset($tab['wp_icon'])) { ?>
									<i class="dashicons-before <?php echo $tab['wp_icon']; ?>"></i>
								<?php } elseif (isset($tab['icon'])) { ?>
									<i class="<?php echo $tab['icon']; ?>"></i>
								<?php } ?>
								<span class="pts-nav-t"><?php echo $tab['label']; ?></span>
							</a>
						</li>
					<?php } ?>
                </ul>
            </nav>
            <div class="supsystic-container supsystic-<?php echo $this->activeTab; ?>">
				<?php
//dispatcherPts::doAction('discountMsg');
?>
				<?php dispatcherPts::doAction('adminContentTop'); ?>
				<?php echo $this->content; ?>
                <div class="clear"></div>
            </div>
            <div class="supsystic-footer-wrapper">
              <div class="supsystic-footer-add-review"><?php
              /* translators: %s: link to the reviews page */
              printf(wp_kses_post(__('Add your <a target="_blank" href="%s">★★★★★</a> on wordpress.org', 'pricing-table-by-supsystic')), esc_url('https://wordpress.org/support/plugin/pricing-table-by-supsystic/reviews/#new-post'));
              ?></div>
              <a href="https://supsystic.com/" target="_blank"><img src="<?php echo PTS_PLUGINS_URL . '/' . PTS_PLUG_NAME; ?>/modules/supsystic_promo/img/supsystic-logo-small.png"></a>
              <div class="supsystic-footer-plugin-version"><?php
              /* translators: %s: plugin version */
              printf(esc_html__('Pricing Tables by Supsystic Version: %s', 'pricing-table-by-supsystic'), esc_html(PTS_VERSION));
              ?></div>
            </div>
        </section>
    </div>
</div>
<!--Option available in PRO version Wnd-->
<div id="ptsOptInProWnd" style="display: none;" title="<?php _e('Improve Free version', 'pricing-table-by-supsystic'); ?>">
	<p>
		<?php printf(
    __('Please be advised that this option is available only in <a target="_blank" href="%s">PRO version</a>. You can <a target="_blank" href="%s" class="button">Get PRO</a> today and get this and other PRO option for your Pricing Tables!', 'pricing-table-by-supsystic'),
    $this->mainLink,
    $this->mainLink,
  ); ?>
	</p>
</div>
