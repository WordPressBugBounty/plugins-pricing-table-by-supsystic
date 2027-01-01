<?php
/*
 * Overview in the look of the Photo Gallery 1.25.0 Overview: what to make, what was made last, what the plugin can do;
 * little text. Without PRO: Free vs PRO and the licences (overviewProOffer.php). The light or dark look is the one of
 * the pages (data-pts-theme of .supsystic-plugin). The moving pictures and the live pictures of the tables:
 * js/admin.overview.js. PRO marks show only without PRO; counts of the plugin are written N+.
 */
$isPro = !empty($this->isPro);
$options = framePts::_()->getModule('options');
$createUrl = $options->getTabUrl('tables_add_new');
$listUrl = $options->getTabUrl('tables');
$ov = PTS_PLUGINS_URL . '/' . PTS_PLUG_NAME . '/modules/supsystic_promo/img/ov/';
$changelog = is_array($this->changelog) ? $this->changelog : [];
$license = $this->license;
$recent = is_array($this->recent) ? $this->recent : [];
$arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
$spark = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z"/></svg>';
$proTag = $isPro ? '' : ' <span class="pts-ov-pro">PRO</span>';
// One item of the Changelog: its tag (New, Improved, Fixed), PRO when it is a PRO item, the text
$newsItem = function ($item) {
  $h = '<li>';
  if ($item['tag'] !== '') {
    $h .= '<i class="is-' . esc_attr($item['key']) . '">' . esc_html($item['tag']) . '</i>';
  }
  $h .= '<span>' . ($item['pro'] ? '<b class="pts-ov-news-pro">PRO</b> ' : '') . esc_html($item['text']) . '</span></li>';
  return $h;
};
?>
<div class="pts-ov" data-pts-ov>

	<?php if ($changelog && empty($this->newsClosed)) {
   $news = $changelog[0]; ?>
		<?php // What's new in the latest version (readme.txt); the cross closes it until the next version ?>
		<section class="pts-ov-wn" data-pts-ov-wn data-version="<?php echo esc_attr($news['version']); ?>" data-ajax-url="<?php echo esc_url(admin_url('admin-ajax.php')); ?>" data-nonce="<?php echo esc_attr($this->newsNonce); ?>">
			<div class="pts-ov-wn-bar">
				<span class="pts-ov-wn-ic" aria-hidden="true"><?php echo $spark; ?></span>
				<button type="button" class="pts-ov-wn-tg" data-pts-ov-wn-toggle aria-expanded="false" aria-controls="pts-ov-wn-body">
					<span class="pts-ov-wn-t"><b><?php
     /* translators: %s: version of the plugin */
     printf(esc_html__("What's new in %s", 'pricing-table-by-supsystic'), esc_html($news['version'])); ?></b><?php if ($news['summary'] !== '') { ?><span><?php echo esc_html($news['summary']); ?></span><?php } ?></span>
					<span class="pts-ov-wn-more"><i class="is-show"><?php esc_html_e('Show', 'pricing-table-by-supsystic'); ?></i><i class="is-hide"><?php esc_html_e('Hide', 'pricing-table-by-supsystic'); ?></i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span>
				</button>
				<button type="button" class="pts-ov-wn-x" data-pts-ov-wn-close aria-label="<?php esc_attr_e('Close', 'pricing-table-by-supsystic'); ?>" title="<?php esc_attr_e('Close', 'pricing-table-by-supsystic'); ?>"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
			</div>
			<div class="pts-ov-wn-body" id="pts-ov-wn-body" hidden>
				<ul class="pts-ov-news-list"><?php foreach ($news['items'] as $item) {
       echo $newsItem($item);
     } ?></ul>
				<?php if (count($changelog) > 1) { ?><button type="button" class="pts-ov-wn-all" data-pts-ov-news><?php esc_html_e('Earlier versions', 'pricing-table-by-supsystic'); ?> →</button><?php } ?>
			</div>
		</section>
	<?php
 } ?>

	<?php // ---------------------------------------------------------------- the top ?>
	<section class="pts-ov-hero">
		<div class="pts-ov-hero-text">
			<?php if ($isPro && $license && $license['state'] === 'active') { ?>
				<a class="pts-ov-chip is-pro" href="<?php echo esc_url($license['url']); ?>"><span class="pts-ov-dot"></span><?php echo esc_html($license['text']); ?></a>
			<?php } elseif ($isPro && $license && in_array($license['state'], ['grace', 'expired'], true)) { ?>
				<a class="pts-ov-chip is-warn" href="<?php echo esc_url($license['url']); ?>"><span class="pts-ov-dot"></span><?php esc_html_e('Renew your PRO license', 'pricing-table-by-supsystic'); ?></a>
			<?php } else { ?>
				<span class="pts-ov-chip"><span class="pts-ov-dot"></span><?php echo $isPro ? 'Pricing Tables PRO by Supsystic' : 'Pricing Tables by Supsystic'; ?></span>
			<?php } ?>
			<h1><?php
   /* translators: %1$s and %2$s wrap the word that is drawn in color */
   printf(esc_html__('Create something %1$sbeautiful%2$s.', 'pricing-table-by-supsystic'), '<em>', '</em>'); ?></h1>
			<p><?php esc_html_e('Pricing plans, comparisons and menus with 500+ ready templates and a live builder.', 'pricing-table-by-supsystic'); ?></p>
			<div class="pts-ov-acts">
				<a class="pts-ov-btn is-main" href="<?php echo esc_url($createUrl); ?>"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><?php esc_html_e('New table', 'pricing-table-by-supsystic'); ?></a>
				<a class="pts-ov-btn" href="<?php echo esc_url($listUrl); ?>"><?php esc_html_e('All tables', 'pricing-table-by-supsystic'); ?></a>
			</div>
			<div class="pts-ov-meta">
				<a href="<?php echo esc_url($listUrl); ?>"><b><?php echo esc_html(number_format_i18n((int) $this->counts['tables'])); ?></b><?php esc_html_e('Tables', 'pricing-table-by-supsystic'); ?></a>
				<a href="<?php echo esc_url($createUrl); ?>"><b>500+</b><?php esc_html_e('Templates', 'pricing-table-by-supsystic'); ?></a>
				<span><b>30+</b><?php esc_html_e('Categories', 'pricing-table-by-supsystic'); ?></span>
			</div>
		</div>
		<div class="pts-ov-flow" data-pts-ov-flow aria-hidden="true">
			<?php for ($n = 1; $n <= 6; $n++) { ?><img src="<?php echo esc_url($ov . sprintf('hero-%02d.webp', $n)); ?>" alt="" decoding="async"><?php } ?>
			<i class="pts-ov-floor"></i>
		</div>
	</section>

	<?php // ---------------------------------------------------------------- what to make ?>
	<div class="pts-ov-h2"><h2><?php esc_html_e('Start with a type', 'pricing-table-by-supsystic'); ?></h2></div>
	<div class="pts-ov-types">
		<a class="pts-ov-card pts-ov-type" href="<?php echo esc_url($createUrl); ?>">
			<span class="pts-ov-pv is-fade" data-pts-ov-fade aria-hidden="true"><?php for ($n = 1; $n <= 3; $n++) { ?><img src="<?php echo esc_url($ov . 'plans-' . $n . '.webp'); ?>" alt="" loading="lazy"<?php echo $n === 1 ? ' class="is-on"' : ''; ?>><?php } ?></span>
			<h3><?php esc_html_e('Plans', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Cards side by side, the best one marked', 'pricing-table-by-supsystic'); ?></p><span class="pts-ov-go"><?php echo $arrow; ?></span>
		</a>
		<a class="pts-ov-card pts-ov-type" href="<?php echo esc_url($createUrl . '#feat=' . rawurlencode('Billing switch')); ?>">
			<span class="pts-ov-pv is-sw" data-pts-ov-sw aria-hidden="true">
				<span class="pts-ov-sw-pill"><i class="is-on"><?php esc_html_e('Monthly', 'pricing-table-by-supsystic'); ?></i><i><?php esc_html_e('Yearly', 'pricing-table-by-supsystic'); ?></i></span>
				<span class="pts-ov-sw-cards">
					<?php foreach ([[__('Starter', 'pricing-table-by-supsystic'), 9, 90], [__('Growth', 'pricing-table-by-supsystic'), 24, 240], [__('Business', 'pricing-table-by-supsystic'), 49, 490]] as $k => $p) { ?>
						<span class="pts-ov-sw-card<?php echo $k === 1 ? ' is-best' : ''; ?>"><em><?php echo esc_html($p[0]); ?></em><b data-m="<?php echo (int) $p[1]; ?>" data-y="<?php echo (int) $p[2]; ?>">$<?php echo (int) $p[1]; ?></b><i></i><i></i><i></i><u></u></span>
					<?php } ?>
				</span>
			</span>
			<h3><?php esc_html_e('Monthly / yearly', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('One switch changes every price', 'pricing-table-by-supsystic'); ?></p><span class="pts-ov-go"><?php echo $arrow; ?></span>
		</a>
		<a class="pts-ov-card pts-ov-type" href="<?php echo esc_url($createUrl . '#cat=' . rawurlencode('Comparison')); ?>">
			<span class="pts-ov-pv is-fade" data-pts-ov-fade aria-hidden="true"><?php for ($n = 1; $n <= 3; $n++) { ?><img src="<?php echo esc_url($ov . 'cmp-' . $n . '.webp'); ?>" alt="" loading="lazy"<?php echo $n === 1 ? ' class="is-on"' : ''; ?>><?php } ?></span>
			<h3><?php esc_html_e('Comparison', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Features line by line', 'pricing-table-by-supsystic'); ?></p><span class="pts-ov-go"><?php echo $arrow; ?></span>
		</a>
		<a class="pts-ov-card pts-ov-type" href="<?php echo esc_url($createUrl); ?>">
			<span class="pts-ov-pv is-ph" data-pts-ov-ph aria-hidden="true"><span class="pts-ov-phone"><span class="pts-ov-screen"><img src="<?php echo esc_url($ov . 'phone-1.webp'); ?>" alt="" loading="lazy" class="is-on"><img src="<?php echo esc_url($ov . 'phone-2.webp'); ?>" alt="" loading="lazy"></span></span></span>
			<h3><?php esc_html_e('Phone layouts', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Stack, swipe, labels or tabs', 'pricing-table-by-supsystic'); ?></p><span class="pts-ov-go"><?php echo $arrow; ?></span>
		</a>
	</div>

	<?php // ---------------------------------------------------------------- what was made last ?>
	<div class="pts-ov-h2"><h2><?php esc_html_e('Continue editing', 'pricing-table-by-supsystic'); ?></h2><?php if ($recent) { ?><a href="<?php echo esc_url($listUrl); ?>"><?php esc_html_e('All tables', 'pricing-table-by-supsystic'); ?> →</a><?php } ?></div>
	<?php if ($recent) { ?>
		<div class="pts-ov-recent">
			<?php foreach ($recent as $r) { ?>
				<a class="pts-ov-card pts-ov-rc" href="<?php echo esc_url($r['edit']); ?>">
					<span class="pts-ov-th"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16M3 9h18"/></svg><?php if ($r['thumb']) { ?><span class="pts-ov-live" data-pts-ov-live="<?php echo esc_url($r['thumb']); ?>"></span><?php } ?></span>
					<span class="pts-ov-rb"><span><b><?php echo esc_html($r['title']); ?></b><small><?php echo esc_html($r['when']); ?></small></span><span class="pts-ov-ed"><?php esc_html_e('Edit', 'pricing-table-by-supsystic'); ?></span></span>
				</a>
			<?php } ?>
		</div>
	<?php } else { ?>
		<a class="pts-ov-card pts-ov-empty" href="<?php echo esc_url($createUrl); ?>"><b><?php esc_html_e('Your tables will show here.', 'pricing-table-by-supsystic'); ?></b><span><?php esc_html_e('Make the first one in about a minute.', 'pricing-table-by-supsystic'); ?></span></a>
	<?php } ?>

	<?php if (!$isPro) {
   // Free vs PRO and the licences, only while PRO is not active
   include __DIR__ . DIRECTORY_SEPARATOR . 'overviewProOffer.php';
 } ?>

	<?php // ---------------------------------------------------------------- what it can do ?>
	<div class="pts-ov-h2"><h2><?php esc_html_e('What you can do', 'pricing-table-by-supsystic'); ?></h2></div>
	<div class="pts-ov-hl">
		<a class="pts-ov-card" href="<?php echo esc_url($createUrl); ?>"><span class="pts-ov-im" style="background-image:url(<?php echo esc_url($ov . 'hl-builder.webp'); ?>)"></span><span class="pts-ov-hb"><h3><?php esc_html_e('Visual builder', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Every change shows at once.', 'pricing-table-by-supsystic'); ?></p></span></a>
		<a class="pts-ov-card" href="<?php echo esc_url($createUrl); ?>"><span class="pts-ov-im" style="background-image:url(<?php echo esc_url($ov . 'hl-templates.webp'); ?>)"></span><span class="pts-ov-hb"><h3><?php esc_html_e('500+ templates', 'pricing-table-by-supsystic'); ?><?php echo $proTag; ?></h3><p><?php echo $isPro ? esc_html__('Pick one, then make it yours.', 'pricing-table-by-supsystic') : esc_html__('35+ templates are free.', 'pricing-table-by-supsystic'); ?></p></span></a>
		<a class="pts-ov-card" href="<?php echo esc_url($createUrl); ?>"><span class="pts-ov-im" style="background-image:url(<?php echo esc_url($ov . 'hl-phones.webp'); ?>)"></span><span class="pts-ov-hb"><h3><?php esc_html_e('Phone layouts', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Looks great on every screen.', 'pricing-table-by-supsystic'); ?></p></span></a>
		<a class="pts-ov-card" href="<?php echo esc_url($listUrl); ?>"><span class="pts-ov-chart" aria-hidden="true"><?php foreach ([40, 62, 48, 78, 66, 92, 84] as $h) { ?><i style="height:<?php echo (int) $h; ?>%"></i><?php } ?></span><span class="pts-ov-hb"><h3><?php esc_html_e('Views and clicks', 'pricing-table-by-supsystic'); ?><?php echo $proTag; ?></h3><p><?php esc_html_e('See which plan sells.', 'pricing-table-by-supsystic'); ?></p></span></a>
	</div>

	<?php // ---------------------------------------------------------------- help ?>
	<div class="pts-ov-help">
		<a class="pts-ov-card" href="https://supsystic.com/docs/pricing-tables/?utm_source=plugin&amp;utm_medium=overview&amp;utm_campaign=pricing_table" target="_blank" rel="noopener"><span class="pts-ov-ic"><svg viewBox="0 0 24 24"><path d="M4 5h6a2 2 0 012 2v12a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v12a2 2 0 012-2h6z"/></svg></span><span><b><?php esc_html_e('Guides', 'pricing-table-by-supsystic'); ?></b><small><?php esc_html_e('Step by step', 'pricing-table-by-supsystic'); ?></small></span></a>
		<?php if ($isPro) { ?>
			<a class="pts-ov-card" href="https://supsystic.com/contact-us/?utm_source=plugin&amp;utm_medium=overview&amp;utm_campaign=pricing_table" target="_blank" rel="noopener"><span class="pts-ov-ic"><svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z"/></svg></span><span><b><?php esc_html_e('Support', 'pricing-table-by-supsystic'); ?></b><small><?php esc_html_e('Chat with our team', 'pricing-table-by-supsystic'); ?></small></span></a>
		<?php } else { ?>
			<a class="pts-ov-card" href="https://wordpress.org/support/plugin/pricing-table-by-supsystic/" target="_blank" rel="noopener"><span class="pts-ov-ic"><svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z"/></svg></span><span><b><?php esc_html_e('Support', 'pricing-table-by-supsystic'); ?></b><small><?php esc_html_e('Forum on WordPress.org', 'pricing-table-by-supsystic'); ?></small></span></a>
		<?php } ?>
		<a class="pts-ov-card" href="https://wordpress.org/support/plugin/pricing-table-by-supsystic/reviews/#new-post" target="_blank" rel="noopener"><span class="pts-ov-ic"><svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.4 5.9.9-4.3 4.1 1 5.9L12 16.5 6.8 19.3l1-5.9L3.5 9.3l5.9-.9z"/></svg></span><span><b><?php esc_html_e('Rate us', 'pricing-table-by-supsystic'); ?></b><small><?php esc_html_e('It helps a lot', 'pricing-table-by-supsystic'); ?></small></span></a>
		<button type="button" class="pts-ov-card pts-ov-newsbtn" data-pts-ov-news aria-haspopup="dialog"><span class="pts-ov-ic"><?php echo $spark; ?></span><span><b><?php esc_html_e("What's new", 'pricing-table-by-supsystic'); ?></b><small><?php
  /* translators: %s: version of the plugin */
  printf(esc_html__('Version %s', 'pricing-table-by-supsystic'), esc_html(PTS_VERSION)); ?></small></span></button>
		<button type="button" class="pts-ov-card pts-ov-sys<?php echo $this->serverIssues ? ' is-warn' : ''; ?>" data-pts-ov-sys aria-expanded="false" aria-controls="pts-ov-server">
			<span class="pts-ov-ok"><?php echo $this->serverIssues ? '!' : '✓'; ?></span><?php echo esc_html($this->serverText); ?>
		</button>
	</div>

	<?php // What's new: the Changelog of readme.txt, the newest version open, the earlier ones under it ?>
	<?php if ($changelog) {
   $latest = $changelog[0]; ?>
		<dialog class="pts-ov-news" data-pts-ov-news-box aria-labelledby="pts-ov-news-title">
			<div class="pts-ov-news-head">
				<span class="pts-ov-chip is-pro"><span class="pts-ov-dot"></span><?php
    /* translators: %s: version of the plugin */
    printf(esc_html__('Version %s', 'pricing-table-by-supsystic'), esc_html($latest['version']));
    echo $latest['date'] !== '' ? ' · ' . esc_html($latest['date']) : ''; ?></span>
				<h2 id="pts-ov-news-title" tabindex="-1" autofocus><?php esc_html_e("What's new", 'pricing-table-by-supsystic'); ?></h2>
				<?php if ($latest['summary'] !== '') { ?><p><?php echo esc_html($latest['summary']); ?></p><?php } ?>
				<button type="button" class="pts-ov-news-x" data-pts-ov-news-close aria-label="<?php esc_attr_e('Close', 'pricing-table-by-supsystic'); ?>"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
			</div>
			<div class="pts-ov-news-body">
				<ul class="pts-ov-news-list"><?php foreach ($latest['items'] as $item) {
        echo $newsItem($item);
      } ?></ul>
				<?php if (count($changelog) > 1) { ?>
					<h3><?php esc_html_e('Earlier versions', 'pricing-table-by-supsystic'); ?></h3>
					<?php foreach (array_slice($changelog, 1) as $v) { ?>
						<details class="pts-ov-news-old">
							<summary><b><?php echo esc_html($v['version']); ?></b><small><?php echo esc_html($v['date']); ?></small><?php if ($v['summary'] !== '') { ?><span><?php echo esc_html($v['summary']); ?></span><?php } ?></summary>
							<ul class="pts-ov-news-list"><?php foreach ($v['items'] as $item) {
           echo $newsItem($item);
         } ?></ul>
						</details>
					<?php } ?>
				<?php } ?>
			</div>
		</dialog>
	<?php
 } ?>
	<div class="pts-ov-card pts-ov-server" id="pts-ov-server" hidden>
		<?php foreach ($this->serverSettings as $title => $element) { ?>
			<div class="<?php echo !empty($element['error']) ? 'is-error' : ''; ?>"><span><?php echo esc_html(trim($title)); ?></span><b><?php echo esc_html(trim((string) $element['value'])); ?></b></div>
		<?php } ?>
	</div>
</div>
