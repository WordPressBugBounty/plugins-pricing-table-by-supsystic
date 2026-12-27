<?php
/*
 * Overview in the look and the order of the other Supsystic overviews (Photo Gallery, Data Tables): the hero, the PRO
 * banner (with PRO) or Free vs PRO with the Get PRO button (without), the three kinds of pricing pages, the builder,
 * the PRO tools, where tables go, videos and server settings; the sidebar has the links and the support card.
 * Pricing Tables is sold on its own (the user, 2026-12-25): nothing here leads to Data Tables. Counts are written
 * N+ (rounded down), PRO marks show only without PRO. The Get PRO link is the PRO link of the plugin (upsellPts::getProUrl).
 */
$isPro = framePts::_()->getModule('supsystic_promo')->isPro();
$upsell = framePts::_()->getModule('upsell');
$options = framePts::_()->getModule('options');
$createUrl = $options->getTabUrl('tables_add_new');
$listUrl = $options->getTabUrl('tables');
$settingsUrl = $options->getTabUrl('settings');
$imgUrl = PTS_PLUGINS_URL . '/' . PTS_PLUG_NAME . '/modules/supsystic_promo/img/';
$proUrl = $upsell ? $upsell->getProUrl('overview') : 'https://supsystic.com/plugins/pricing-table/?utm_source=plugin&utm_medium=overview&utm_campaign=pricing_table';
// The PRO mark of a capability: only while PRO is not active
$proTag = $isPro ? '' : '<span class="pts-overview-tag pts-overview-tag-pro">PRO</span>';
$heroMock = '<div class="pts-ov-mock">' .
  '<div class="pts-ov-mock-switch"><b>' . esc_html__('Monthly', 'pricing-table-by-supsystic') . '</b><b>' . esc_html__('Yearly', 'pricing-table-by-supsystic') . '</b></div>' .
  '<div class="pts-ov-mock-cols">' .
  '<div class="pts-ov-mock-col"><b>' . esc_html__('Starter', 'pricing-table-by-supsystic') . '</b><strong>$9</strong><small>' . esc_html__('per month', 'pricing-table-by-supsystic') . '</small><i></i><i></i><i></i><span>' . esc_html__('Choose', 'pricing-table-by-supsystic') . '</span></div>' .
  '<div class="pts-ov-mock-col is-best"><em>' . esc_html__('Most popular', 'pricing-table-by-supsystic') . '</em><b>' . esc_html__('Growth', 'pricing-table-by-supsystic') . '</b><strong>$29</strong><small>' . esc_html__('per month', 'pricing-table-by-supsystic') . '</small><i></i><i></i><i></i><i></i><span>' . esc_html__('Choose', 'pricing-table-by-supsystic') . '</span></div>' .
  '<div class="pts-ov-mock-col"><b>' . esc_html__('Business', 'pricing-table-by-supsystic') . '</b><strong>$59</strong><small>' . esc_html__('per month', 'pricing-table-by-supsystic') . '</small><i></i><i></i><i></i><span>' . esc_html__('Choose', 'pricing-table-by-supsystic') . '</span></div>' .
  '</div></div>';
?>
<div class="pts-overview">
	<section class="pts-overview-hero">
		<div class="pts-overview-hero-copy">
			<div class="pts-overview-kicker">
				<img src="<?php echo esc_url($imgUrl . 'plugin-icon.png'); ?>" alt="">
				<span><?php echo $isPro ? 'Pricing Tables PRO by Supsystic' : 'Pricing Tables by Supsystic'; ?></span>
			</div>
			<h1><?php esc_html_e('Pricing tables that make the right plan easy to pick.', 'pricing-table-by-supsystic'); ?></h1>
			<p><?php esc_html_e('Build pricing plans and comparison tables in a visual builder: pick a template, type your prices right on the table, mark the plan you want to sell and undo any step. Publish with a Gutenberg block, an Elementor widget or a shortcode.', 'pricing-table-by-supsystic'); ?></p>
			<div class="pts-overview-actions">
				<a class="button button-primary button-hero" href="<?php echo esc_url($createUrl); ?>"><i class="fa fa-plus"></i> <?php esc_html_e('Add New Table', 'pricing-table-by-supsystic'); ?></a>
				<a class="button button-secondary button-hero" href="<?php echo esc_url($listUrl); ?>"><i class="fa fa-list"></i> <?php esc_html_e('All tables', 'pricing-table-by-supsystic'); ?></a>
				<?php if (!$isPro) { ?>
					<a class="button button-secondary button-hero pts-overview-pro-button" href="<?php echo esc_url($proUrl); ?>" target="_blank" rel="noopener"><i class="fa fa-star"></i> <?php esc_html_e('Get PRO', 'pricing-table-by-supsystic'); ?></a>
				<?php } ?>
			</div>
			<div class="pts-overview-trust">
				<span><i class="fa fa-check"></i> <?php esc_html_e('No code required', 'pricing-table-by-supsystic'); ?></span>
				<span><i class="fa fa-check"></i> <?php esc_html_e('Responsive on every screen', 'pricing-table-by-supsystic'); ?></span>
				<span><i class="fa fa-check"></i> <?php esc_html_e('Unlimited tables, columns and rows', 'pricing-table-by-supsystic'); ?></span>
			</div>
		</div>
		<div class="pts-overview-hero-media is-pricing" aria-hidden="true"><?php echo $heroMock; ?></div>
	</section>

	<?php if ($isPro) { ?>
		<section class="pts-overview-license-banner">
			<div class="pts-overview-license-banner-aside" aria-hidden="true"><i class="fa fa-check-circle"></i><strong>PRO</strong><span><?php esc_html_e('toolkit active', 'pricing-table-by-supsystic'); ?></span></div>
			<div class="pts-overview-license-banner-content">
				<span class="pts-overview-pill"><?php esc_html_e('PRO enabled', 'pricing-table-by-supsystic'); ?></span>
				<h2><?php esc_html_e('Your complete pricing toolkit is active.', 'pricing-table-by-supsystic'); ?></h2>
				<p><?php esc_html_e('500+ templates, the switch with any number of options, payment buttons, countdowns, the usage slider, live shop prices, views and clicks of every plan and your own templates are ready in the builder.', 'pricing-table-by-supsystic'); ?></p>
				<a class="button button-primary" href="<?php echo esc_url($listUrl); ?>"><i class="fa fa-arrow-right"></i> <?php esc_html_e('Open your tables', 'pricing-table-by-supsystic'); ?></a>
			</div>
		</section>
	<?php } ?>

	<section class="pts-overview-wide">
		<div class="pts-overview-section-heading">
			<div><span class="pts-overview-pill"><?php esc_html_e('One builder', 'pricing-table-by-supsystic'); ?></span><h2><?php esc_html_e('Every kind of pricing page.', 'pricing-table-by-supsystic'); ?></h2></div>
			<p><?php esc_html_e('From a simple price list to a feature comparison and a sales page that counts down.', 'pricing-table-by-supsystic'); ?></p>
		</div>
		<div class="pts-overview-product-grid">
			<article class="pts-overview-product-card is-pricing">
				<div class="pts-overview-product-icon"><i class="fa fa-columns"></i></div>
				<div class="pts-overview-product-title"><span><?php esc_html_e('Pricing plans', 'pricing-table-by-supsystic'); ?></span><small><?php esc_html_e('SaaS, hosting, memberships and services', 'pricing-table-by-supsystic'); ?></small></div>
				<div class="pts-overview-product-preview is-pricing" aria-hidden="true"><span>$9</span><span class="is-featured">$29</span><span>$59</span></div>
				<ul>
					<li><i class="fa fa-check"></i> <?php esc_html_e('A featured plan and badges such as "Most popular"', 'pricing-table-by-supsystic'); ?></li>
					<li><i class="fa fa-check"></i> <?php esc_html_e('Prices with the old price struck through', 'pricing-table-by-supsystic'); ?></li>
					<li><i class="fa fa-check"></i> <?php esc_html_e('A Monthly / Yearly switch', 'pricing-table-by-supsystic'); ?></li>
					<li><i class="fa fa-check"></i> <?php esc_html_e('Buy buttons and WooCommerce add to cart', 'pricing-table-by-supsystic'); ?></li>
				</ul>
				<a href="#pts-build-suite"><?php esc_html_e('Explore the builder', 'pricing-table-by-supsystic'); ?> <i class="fa fa-arrow-down"></i></a>
			</article>
			<article class="pts-overview-product-card is-data">
				<div class="pts-overview-product-icon"><i class="fa fa-table"></i></div>
				<div class="pts-overview-product-title"><span><?php esc_html_e('Comparison tables', 'pricing-table-by-supsystic'); ?></span><small><?php esc_html_e('Features, specs and plans side by side', 'pricing-table-by-supsystic'); ?></small></div>
				<div class="pts-overview-product-preview is-table" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
				<ul>
					<li><i class="fa fa-check"></i> <?php esc_html_e('Check and cross icons, ratings with stars', 'pricing-table-by-supsystic'); ?></li>
					<li><i class="fa fa-check"></i> <?php esc_html_e('Merged cells and tooltips on any row', 'pricing-table-by-supsystic'); ?></li>
					<li><i class="fa fa-check"></i> <?php esc_html_e('A description column with the names of the features', 'pricing-table-by-supsystic'); ?></li>
					<li><i class="fa fa-check"></i> <?php esc_html_e('Phone layouts: stack, swipe, labels or tabs', 'pricing-table-by-supsystic'); ?></li>
				</ul>
				<a href="#pts-build-suite"><?php esc_html_e('Explore the builder', 'pricing-table-by-supsystic'); ?> <i class="fa fa-arrow-down"></i></a>
			</article>
			<article class="pts-overview-product-card is-woo">
				<div class="pts-overview-product-icon"><i class="fa fa-bolt"></i></div>
				<div class="pts-overview-product-title"><span><?php esc_html_e('Sales pages', 'pricing-table-by-supsystic'); ?></span><small><?php esc_html_e('Offers that sell while they last', 'pricing-table-by-supsystic'); ?></small></div>
				<div class="pts-overview-product-preview is-products" aria-hidden="true"><span><i></i><b>Basic</b><em>$9</em></span><span><i></i><b>Plus</b><em>$19</em></span><span><i></i><b>Pro</b><em>$29</em></span></div>
				<ul>
					<li><i class="fa fa-check"></i> <?php esc_html_e('Countdowns to the end of an offer', 'pricing-table-by-supsystic'); ?></li>
					<li><i class="fa fa-check"></i> <?php esc_html_e('Plans shown only between two dates', 'pricing-table-by-supsystic'); ?></li>
					<li><i class="fa fa-check"></i> <?php esc_html_e('Live WooCommerce prices', 'pricing-table-by-supsystic'); ?></li>
					<li><i class="fa fa-check"></i> <?php esc_html_e('Views and clicks of every plan', 'pricing-table-by-supsystic'); ?></li>
				</ul>
				<a href="#pts-sell-suite"><?php esc_html_e('Explore the PRO tools', 'pricing-table-by-supsystic'); ?> <i class="fa fa-arrow-down"></i></a>
			</article>
		</div>
		<?php if (!$isPro) { ?>
			<?php include __DIR__ . DIRECTORY_SEPARATOR . 'overviewProOffer.php'; ?>
		<?php } ?>
	</section>

	<section class="pts-overview-layout">
		<div class="pts-overview-main">
			<section id="pts-build-suite" class="pts-overview-suite is-gallery-suite">
				<div class="pts-overview-suite-head">
					<div class="pts-overview-suite-icon"><i class="fa fa-table"></i></div>
					<div><span class="pts-overview-pill"><?php esc_html_e('New builder', 'pricing-table-by-supsystic'); ?></span><h2><?php esc_html_e('Edit the table right where visitors will see it.', 'pricing-table-by-supsystic'); ?></h2><p><?php esc_html_e('Every text, price, icon and button is edited on the table itself. Add plans and rows in one click, drag them into order, move any block with the arrows and undo any step.', 'pricing-table-by-supsystic'); ?></p></div>
				</div>
				<div class="pts-overview-capability-grid">
					<article><i class="fa fa-pencil"></i><h3><?php esc_html_e('Visual editor', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Click any cell to change its text, font, color and size. Undo and redo keep every step safe.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-th-large"></i><h3><?php esc_html_e('Templates', 'pricing-table-by-supsystic'); ?></h3><p><?php echo $isPro ? esc_html__('500+ templates for hosting, SaaS, shops, restaurants and teams; switch a table to another one at any time and keep its texts.', 'pricing-table-by-supsystic') : esc_html__('7 templates to start from, 50+ with PRO; switch a table to another one at any time and keep its texts.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-certificate"></i><h3><?php esc_html_e('Badges and buttons', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Mark the plan to sell with a ring and a label or a badge, add buy buttons with any link, icons and tooltips.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-usd"></i><h3><?php esc_html_e('Prices that sell', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('A price with the old price struck through, the currency and the period; ratings with stars next to it.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-mobile"></i><h3><?php esc_html_e('Responsive tables', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('On phones plans stack, swipe, turn into tabs or show a label on every row; preview desktop, tablet and phone in the builder.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-code"></i><h3><?php esc_html_e('CSS, HTML and export', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Edit the CSS and HTML of a table, clone it, and move tables between sites with JSON export and import.', 'pricing-table-by-supsystic'); ?></p></article>
				</div>
			</section>

			<section id="pts-sell-suite" class="pts-overview-suite is-pricing-suite">
				<div class="pts-overview-suite-head">
					<div class="pts-overview-suite-icon"><i class="fa fa-line-chart"></i></div>
					<div><span class="pts-overview-pill"><?php esc_html_e('PRO tools', 'pricing-table-by-supsystic'); ?></span><h2><?php esc_html_e('Everything a pricing page needs to sell.', 'pricing-table-by-supsystic'); ?></h2><p><?php esc_html_e('Switches, payment buttons, countdowns and the numbers that show which plan works.', 'pricing-table-by-supsystic'); ?></p></div>
				</div>
				<div class="pts-overview-capability-grid">
					<article><i class="fa fa-toggle-on"></i><?php echo $proTag; ?><h3><?php esc_html_e('Monthly / yearly switch', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Any number of options as buttons, radio buttons or a list, styled your way: colours, shape, size, font and place. Free has two options in the look of the template.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-credit-card"></i><?php echo $proTag; ?><h3><?php esc_html_e('Payment buttons', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Buttons that open PayPal, Stripe (Link), Paddle, Gumroad or Mollie checkout; WooCommerce add to cart is in Free.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-clock-o"></i><?php echo $proTag; ?><h3><?php esc_html_e('Countdowns', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Tiles or a line of text that count down to the end of an offer, at the same moment for every visitor.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-sliders"></i><?php echo $proTag; ?><h3><?php esc_html_e('Usage slider', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Visitors choose how many users, seats or GB they need, and the price of every plan follows.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-shopping-bag"></i><?php echo $proTag; ?><h3><?php esc_html_e('Live shop prices', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('The name, price or picture of a WooCommerce product, always the shop’s current one.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-eye"></i><?php echo $proTag; ?><h3><?php esc_html_e('Who sees a plan', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Show a plan only to logged-in visitors, only to guests, or to visitors who come with a link.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-calendar"></i><?php echo $proTag; ?><h3><?php esc_html_e('Scheduled columns', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Give a plan a show-from and a show-until date: a holiday offer appears and goes away on its own.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-magic"></i><?php echo $proTag; ?><h3><?php esc_html_e('Effects', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('A sticky header row, groups of rows that open and close, entrance animations, progress bars and circles.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-bar-chart"></i><?php echo $proTag; ?><h3><?php esc_html_e('Views and clicks', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('See how often every plan is seen and clicked, day by day. Nothing about visitors is kept.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-paint-brush"></i><?php echo $proTag; ?><h3><?php esc_html_e('Your own templates', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Save a table as a template and give its design to other tables; they keep their texts and prices.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-bolt"></i><?php echo $proTag; ?><h3><?php esc_html_e('Load on click', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('The table waits behind its title and loads only when a visitor opens it.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-users"></i><?php echo $proTag; ?><h3><?php esc_html_e('Access for your team', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Let editors and other roles update the prices without full admin rights.', 'pricing-table-by-supsystic'); ?></p></article>
				</div>
				<?php if (!$isPro) { ?>
					<div class="pts-overview-suite-upgrade">
						<div><strong><?php esc_html_e('Make the page sell', 'pricing-table-by-supsystic'); ?></strong><span><?php esc_html_e('450+ more templates and every PRO tool above, in the same builder; your tables stay as they are.', 'pricing-table-by-supsystic'); ?></span></div>
						<a class="button pts-overview-suite-upgrade-button" href="<?php echo esc_url($proUrl); ?>" target="_blank" rel="noopener"><i class="fa fa-star"></i> <?php esc_html_e('Get PRO', 'pricing-table-by-supsystic'); ?></a>
					</div>
				<?php } ?>
			</section>

			<section id="pts-publish-suite" class="pts-overview-suite is-woo-suite">
				<div class="pts-overview-suite-head">
					<div class="pts-overview-suite-icon"><i class="fa fa-globe"></i></div>
					<div><span class="pts-overview-pill"><?php esc_html_e('Publish', 'pricing-table-by-supsystic'); ?></span><h2><?php esc_html_e('Works where you build your pages.', 'pricing-table-by-supsystic'); ?></h2><p><?php esc_html_e('Add a table with a block, a widget or a shortcode and see it live in the editor of the page.', 'pricing-table-by-supsystic'); ?></p></div>
				</div>
				<div class="pts-overview-capability-grid">
					<article><i class="fa fa-cube"></i><h3><?php esc_html_e('Gutenberg block', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('Pick a table in the sidebar and see it live in the editor, with links to edit it.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-th"></i><h3><?php esc_html_e('Elementor widget', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('A live preview in Elementor with the table picker in the panel.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-terminal"></i><h3><?php esc_html_e('Shortcode and widget', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('A shortcode for any page, post or page builder, a widget for sidebars and PHP for themes.', 'pricing-table-by-supsystic'); ?></p></article>
					<article><i class="fa fa-language"></i><h3><?php esc_html_e('In your language', 'pricing-table-by-supsystic'); ?></h3><p><?php esc_html_e('The admin and the builder in 10 languages; the texts of your tables stay as you write them.', 'pricing-table-by-supsystic'); ?></p></article>
				</div>
			</section>

			<section class="pts-overview-pro-panel">
				<div>
					<span class="pts-overview-pill"><?php echo $isPro ? esc_html__('PRO enabled', 'pricing-table-by-supsystic') : esc_html__('Built to sell', 'pricing-table-by-supsystic'); ?></span>
					<h2><?php echo $isPro ? esc_html__('Everything is ready for your next pricing page.', 'pricing-table-by-supsystic') : esc_html__('Go beyond a simple price list.', 'pricing-table-by-supsystic'); ?></h2>
					<p><?php echo $isPro ? esc_html__('Start from one of 500+ templates and publish the table with a block, a widget or a shortcode.', 'pricing-table-by-supsystic') : esc_html__('PRO turns the table into a sales page: 35+ more templates, a switch with any options, payment buttons, countdowns, the usage slider and the numbers of every plan.', 'pricing-table-by-supsystic'); ?></p>
				</div>
				<div class="pts-overview-pro-list">
					<span><i class="fa fa-check"></i> <?php esc_html_e('500+ templates', 'pricing-table-by-supsystic'); ?></span>
					<span><i class="fa fa-check"></i> <?php esc_html_e('A switch with any number of options', 'pricing-table-by-supsystic'); ?></span>
					<span><i class="fa fa-check"></i> <?php esc_html_e('PayPal, Stripe (Link), Paddle, Gumroad and Mollie buttons', 'pricing-table-by-supsystic'); ?></span>
					<span><i class="fa fa-check"></i> <?php esc_html_e('Countdowns and scheduled plans', 'pricing-table-by-supsystic'); ?></span>
					<span><i class="fa fa-check"></i> <?php esc_html_e('Usage slider and live shop prices', 'pricing-table-by-supsystic'); ?></span>
					<span><i class="fa fa-check"></i> <?php esc_html_e('Views and clicks of every plan', 'pricing-table-by-supsystic'); ?></span>
				</div>
				<?php if (!$isPro) { ?>
					<a class="button button-primary button-hero pts-overview-upgrade-cta" href="<?php echo esc_url($proUrl); ?>" target="_blank" rel="noopener"><i class="fa fa-star"></i> <?php esc_html_e('Get Pricing Tables PRO', 'pricing-table-by-supsystic'); ?></a>
				<?php } ?>
			</section>

			<section id="pts-overview-videos" class="pts-overview-video-grid">
				<?php // the old "Video tutorial" here was a PopUp video; there is no Pricing Tables one: the guides instead ?>
				<article class="pts-overview-card pts-overview-support-card">
					<div class="pts-overview-card-head"><div><span class="pts-overview-pill"><?php esc_html_e('Learn', 'pricing-table-by-supsystic'); ?></span><h2><?php esc_html_e('Step-by-step guides', 'pricing-table-by-supsystic'); ?></h2></div></div>
					<p><?php esc_html_e('How to build a table in the builder, add a switch, payment buttons and a countdown, and put the table on a page.', 'pricing-table-by-supsystic'); ?></p>
					<a class="button button-primary" href="https://supsystic.com/docs/pricing-tables/?utm_source=plugin&amp;utm_medium=overview&amp;utm_campaign=pricing_table" target="_blank" rel="noopener"><i class="fa fa-book"></i> <?php esc_html_e('Open the documentation', 'pricing-table-by-supsystic'); ?></a>
				</article>
				<article class="pts-overview-card">
					<div class="pts-overview-card-head"><div><span class="pts-overview-pill"><?php esc_html_e('Discover', 'pricing-table-by-supsystic'); ?></span><h2><?php esc_html_e('Supsystic overview', 'pricing-table-by-supsystic'); ?></h2></div></div>
					<div class="pts-overview-video-frame"><iframe title="<?php esc_attr_e('Supsystic overview', 'pricing-table-by-supsystic'); ?>" src="https://www.youtube.com/embed/dKd_9g6JzfU" frameborder="0" allowfullscreen loading="lazy"></iframe></div>
				</article>
			</section>

			<section id="pts-overview-server" class="pts-overview-card">
				<div class="pts-overview-card-head"><div><span class="pts-overview-pill"><?php esc_html_e('Diagnostics', 'pricing-table-by-supsystic'); ?></span><h2><?php esc_html_e('Server settings', 'pricing-table-by-supsystic'); ?></h2></div><p><?php esc_html_e('Useful environment details for troubleshooting.', 'pricing-table-by-supsystic'); ?></p></div>
				<div class="pts-overview-server-grid">
					<?php foreach ($this->serverSettings as $title => $element) { ?>
						<div class="pts-overview-server-item<?php echo !empty($element['error']) ? ' is-error' : ''; ?>"><span><?php echo esc_html(trim($title)); ?></span><strong><?php echo esc_html(trim((string) $element['value'])); ?></strong></div>
					<?php } ?>
				</div>
			</section>
		</div>

		<aside class="pts-overview-sidebar">
			<section class="pts-overview-card pts-overview-resource-card">
				<span class="pts-overview-pill"><?php esc_html_e('Resources', 'pricing-table-by-supsystic'); ?></span><h2><?php esc_html_e('Useful links', 'pricing-table-by-supsystic'); ?></h2>
				<a class="pts-overview-resource-link" href="<?php echo esc_url($createUrl); ?>"><i class="fa fa-plus-circle"></i> <?php esc_html_e('Create a new table', 'pricing-table-by-supsystic'); ?></a>
				<a class="pts-overview-resource-link" href="<?php echo esc_url($listUrl); ?>"><i class="fa fa-list"></i> <?php esc_html_e('Manage tables', 'pricing-table-by-supsystic'); ?></a>
				<a class="pts-overview-resource-link" href="<?php echo esc_url($settingsUrl); ?>"><i class="fa fa-cog"></i> <?php esc_html_e('Settings', 'pricing-table-by-supsystic'); ?></a>
				<a class="pts-overview-resource-link" href="#pts-build-suite"><i class="fa fa-table"></i> <?php esc_html_e('Editor features', 'pricing-table-by-supsystic'); ?></a>
				<a class="pts-overview-resource-link" href="#pts-sell-suite"><i class="fa fa-star"></i> <?php esc_html_e('PRO tools', 'pricing-table-by-supsystic'); ?></a>
				<a class="pts-overview-resource-link" href="#pts-overview-videos"><i class="fa fa-play"></i> <?php esc_html_e('Guides and video', 'pricing-table-by-supsystic'); ?></a>
				<a class="pts-overview-resource-link" href="#pts-overview-server"><i class="fa fa-cog"></i> <?php esc_html_e('Server settings', 'pricing-table-by-supsystic'); ?></a>
				<a class="pts-overview-resource-link" href="https://supsystic.com/docs/pricing-tables/?utm_source=plugin&amp;utm_medium=overview&amp;utm_campaign=pricing_table" target="_blank" rel="noopener"><i class="fa fa-book"></i> <?php esc_html_e('Documentation', 'pricing-table-by-supsystic'); ?></a>
			</section>

			<section class="pts-overview-card pts-overview-outcome-card">
				<span class="pts-overview-pill"><?php esc_html_e('Popular uses', 'pricing-table-by-supsystic'); ?></span><h2><?php esc_html_e('One plugin, many pages', 'pricing-table-by-supsystic'); ?></h2>
				<ul>
					<li><?php esc_html_e('SaaS and app plans', 'pricing-table-by-supsystic'); ?></li>
					<li><?php esc_html_e('Hosting and server packages', 'pricing-table-by-supsystic'); ?></li>
					<li><?php esc_html_e('Memberships and courses', 'pricing-table-by-supsystic'); ?></li>
					<li><?php esc_html_e('Agency and freelance services', 'pricing-table-by-supsystic'); ?></li>
					<li><?php esc_html_e('Product and feature comparisons', 'pricing-table-by-supsystic'); ?></li>
					<li><?php esc_html_e('Black Friday and launch offers', 'pricing-table-by-supsystic'); ?></li>
				</ul>
			</section>

			<section id="pts-overview-support" class="pts-overview-card pts-overview-support-card">
				<span class="pts-overview-pill"><?php esc_html_e('Support', 'pricing-table-by-supsystic'); ?></span><h2><?php esc_html_e('Need help with a table?', 'pricing-table-by-supsystic'); ?></h2><p><?php esc_html_e('Send us your question, issue or feature request. The Supsystic support team will help you choose the right setup.', 'pricing-table-by-supsystic'); ?></p>
				<a class="button button-primary" href="https://supsystic.com/contact-us/" target="_blank" rel="noopener"><i class="fa fa-life-ring"></i> <?php esc_html_e('Contact support', 'pricing-table-by-supsystic'); ?></a>
			</section>
		</aside>
	</section>
</div>
