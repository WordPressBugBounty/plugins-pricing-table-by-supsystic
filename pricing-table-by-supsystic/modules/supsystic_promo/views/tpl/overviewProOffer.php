<?php
/*
 * Free vs PRO and the licences on the Overview, only while PRO is not active: the comparison of the Photo Gallery
 * Overview (two rings, groups with a meter, a filter, line by line) and the licences of supsystic.com with the Bundle
 * ($this->pricing: the shared Supsystic pricing component, pricing/configs/pt.json). Only what is true of 1.16.0;
 * counts of the plugin are written N+ (rounded down). Pricing Tables is sold on its own: nothing leads to Data Tables.
 */
$yes = '<span class="ptsMtxYes"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.6" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5"/></svg></span>';
$no = '<span class="ptsMtxNo"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.4" stroke="currentColor"><path stroke-linecap="round" d="M5 12h14"/></svg></span>';
// a row: [capability, hint, Free (true / false / text), PRO (true / text)]; a row with something in Free counts for Free
$groups = [
  [__('Builder', 'pricing-table-by-supsystic'), '<path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/>', [
    [__('Visual builder right on the table', 'pricing-table-by-supsystic'), __('Click any text and type; the settings of what you click open on the right', 'pricing-table-by-supsystic'), true, true],
    [__('Undo and Redo with history', 'pricing-table-by-supsystic'), '', true, true],
    [__('Desktop, tablet and phone previews', 'pricing-table-by-supsystic'), '', true, true],
    [__('Drag and drop any object to any cell', 'pricing-table-by-supsystic'), '', true, true],
    [__('Duplicate and delete with Undo', 'pricing-table-by-supsystic'), '', true, true],
    [__('Light or dark workspace', 'pricing-table-by-supsystic'), '', true, true],
    [__('HTML and CSS editor', 'pricing-table-by-supsystic'), '', true, true],
  ]],
  [__('Templates', 'pricing-table-by-supsystic'), '<path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25a2.25 2.25 0 01-2.25-2.25v-2.25z"/>', [
    [__('Templates', 'pricing-table-by-supsystic'), __('30+ categories, from SaaS and hosting to restaurants, weddings and travel', 'pricing-table-by-supsystic'), '35+', '500+'],
    [__('Search in your language, styles and features', 'pricing-table-by-supsystic'), '', true, true],
    [__('4 colour palettes for every new template', 'pricing-table-by-supsystic'), '', true, true],
    [__('A new template at any time, your texts kept', 'pricing-table-by-supsystic'), '', true, true],
    [__('Live preview before you pick', 'pricing-table-by-supsystic'), __('Desktop, tablet and phone', 'pricing-table-by-supsystic'), __('Free templates', 'pricing-table-by-supsystic'), __('Every template', 'pricing-table-by-supsystic')],
    [__('Your own templates', 'pricing-table-by-supsystic'), __('Save a table as a template and give its design to other tables', 'pricing-table-by-supsystic'), false, true],
  ]],
  [__('Plans and objects', 'pricing-table-by-supsystic'), '<path stroke-linecap="round" stroke-linejoin="round" d="M3.75 4.5h4.5v15h-4.5zM9.75 4.5h4.5v15h-4.5zM15.75 4.5h4.5v15h-4.5z"/>', [
    [__('Unlimited tables, plans and rows', 'pricing-table-by-supsystic'), '', true, true],
    [__('Text, price, button, icon, image, video and star rating', 'pricing-table-by-supsystic'), '', true, true],
    [__('A "Most popular" plan, badges, tooltips and merged cells', 'pricing-table-by-supsystic'), '', true, true],
    [__('Sale prices with the old price struck through', 'pricing-table-by-supsystic'), '', true, true],
    [__('Images and videos: size, shape, crop and place', 'pricing-table-by-supsystic'), __('Own values for tablets and phones, filters at rest and on hover', 'pricing-table-by-supsystic'), true, true],
    [__('Buttons in your own colours, hover included', 'pricing-table-by-supsystic'), '', true, true],
    [__('Countdowns', 'pricing-table-by-supsystic'), __('Tiles or a line of text, the same moment for every visitor', 'pricing-table-by-supsystic'), false, true],
    [__('Progress bars and circles', 'pricing-table-by-supsystic'), '', false, true],
  ]],
  [__('Switch and prices', 'pricing-table-by-supsystic'), '<path stroke-linecap="round" stroke-linejoin="round" d="M7.5 7.5h9a4.5 4.5 0 010 9h-9a4.5 4.5 0 010-9z"/><circle cx="16.5" cy="12" r="2.25"/>', [
    [__('Monthly / yearly switch', 'pricing-table-by-supsystic'), __('With a "Save 20%" badge', 'pricing-table-by-supsystic'), __('2 options', 'pricing-table-by-supsystic'), __('Any number', 'pricing-table-by-supsystic')],
    [__('Switch styles', 'pricing-table-by-supsystic'), __('Buttons, radio buttons or a list; colours, shape, size and place', 'pricing-table-by-supsystic'), __('Template look', 'pricing-table-by-supsystic'), __('Your own', 'pricing-table-by-supsystic')],
    [__('Usage slider', 'pricing-table-by-supsystic'), __('Visitors choose users, seats or GB and every price follows', 'pricing-table-by-supsystic'), false, true],
    [__('Live WooCommerce products', 'pricing-table-by-supsystic'), __('The picture, name and price of a product, sale prices included', 'pricing-table-by-supsystic'), false, true],
  ]],
  [__('Selling', 'pricing-table-by-supsystic'), '<path stroke-linecap="round" stroke-linejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z"/>', [
    [__('WooCommerce add-to-cart button', 'pricing-table-by-supsystic'), __('A product or a variation, with a coupon', 'pricing-table-by-supsystic'), true, true],
    [__('Payment buttons', 'pricing-table-by-supsystic'), 'PayPal, Stripe (Link), Paddle, Gumroad, Mollie', false, true],
    [__('Plans shown between two dates', 'pricing-table-by-supsystic'), __('A holiday offer comes and goes on its own', 'pricing-table-by-supsystic'), false, true],
    [__('Plans for logged-in visitors, guests or visitors with a link', 'pricing-table-by-supsystic'), '', false, true],
    [__('Views and clicks of every plan', 'pricing-table-by-supsystic'), __('Day by day; nothing about visitors is kept', 'pricing-table-by-supsystic'), false, true],
  ]],
  [__('Phones and effects', 'pricing-table-by-supsystic'), '<path stroke-linecap="round" stroke-linejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3"/>', [
    [__('Phone layouts', 'pricing-table-by-supsystic'), __('Stack, Swipe, Labels or Tabs', 'pricing-table-by-supsystic'), true, true],
    [__('Hide a plan, a row or an object on any device', 'pricing-table-by-supsystic'), '', true, true],
    [__('Sticky header row', 'pricing-table-by-supsystic'), '', false, true],
    [__('Groups of rows that open and close', 'pricing-table-by-supsystic'), '', false, true],
    [__('Entrance animations', 'pricing-table-by-supsystic'), '', false, true],
    [__('Load the table on click', 'pricing-table-by-supsystic'), '', false, true],
  ]],
  [__('Publish and manage', 'pricing-table-by-supsystic'), '<path stroke-linecap="round" stroke-linejoin="round" d="M12 21a9 9 0 100-18 9 9 0 000 18zM3.6 9h16.8M3.6 15h16.8M12 3a15 15 0 010 18M12 3a15 15 0 000 18"/>', [
    [__('Gutenberg block, Elementor widget, classic widget and shortcode', 'pricing-table-by-supsystic'), '', true, true],
    [__('Google rich results (Schema.org)', 'pricing-table-by-supsystic'), '', true, true],
    [__('Keyboard and screen reader support', 'pricing-table-by-supsystic'), '', true, true],
    [__('Backups, export and import', 'pricing-table-by-supsystic'), '', true, true],
    [__('Live previews in the list of tables', 'pricing-table-by-supsystic'), '', true, true],
    [__('Translated into 9+ languages', 'pricing-table-by-supsystic'), '', true, true],
    [__('Access for other user roles', 'pricing-table-by-supsystic'), '', false, true],
  ]],
  [__('Support', 'pricing-table-by-supsystic'), '<path stroke-linecap="round" stroke-linejoin="round" d="M16.712 4.33a9.027 9.027 0 011.652 1.306c.51.51.944 1.064 1.306 1.652M16.712 4.33l-3.448 4.138m3.448-4.138a9.014 9.014 0 00-9.424 0M19.67 7.288l-4.138 3.448m4.138-3.448a9.014 9.014 0 010 9.424m-4.138-5.976a3.736 3.736 0 00-.88-1.388 3.737 3.737 0 00-1.388-.88m2.268 2.268a3.765 3.765 0 010 2.528m-2.268-4.796a3.765 3.765 0 00-2.528 0m4.796 4.796c-.181.506-.475.982-.88 1.388a3.736 3.736 0 01-1.388.88m2.268-2.268l4.138 3.448m0 0a9.027 9.027 0 01-1.306 1.652c-.51.51-1.064.944-1.652 1.306m0 0l-3.448-4.138m3.448 4.138a9.014 9.014 0 01-9.424 0m5.976-4.138a3.765 3.765 0 01-2.528 0m0 0a3.736 3.736 0 01-1.388-.88 3.737 3.737 0 01-.88-1.388m2.268 2.268L7.288 19.67m0 0a9.024 9.024 0 01-1.652-1.306 9.027 9.027 0 01-1.306-1.652m0 0l4.138-3.448M4.33 16.712a9.014 9.014 0 010-9.424m4.138 5.976a3.765 3.765 0 010-2.528m0 0c.181-.506.475-.982.88-1.388a3.736 3.736 0 011.388-.88m-2.268 2.268L4.33 7.288m6.406 1.18L7.288 4.33m0 0a9.024 9.024 0 00-1.652 1.306A9.025 9.025 0 004.33 7.288"/>', [
    [__('Support', 'pricing-table-by-supsystic'), '', __('Community forum', 'pricing-table-by-supsystic'), __('Priority support', 'pricing-table-by-supsystic')],
    [__('Updates and guarantee', 'pricing-table-by-supsystic'), '', __('Free updates', 'pricing-table-by-supsystic'), __('Pro updates + 30-day refund', 'pricing-table-by-supsystic')],
  ]],
];
$total = 0;
$inFree = 0;
foreach ($groups as $g) {
  foreach ($g[2] as $row) {
    $total++;
    $inFree += $row[2] !== false ? 1 : 0;
  }
}
$cell = function ($v, $muted) use ($yes, $no) {
  if ($v === true) {
    return $yes;
  }
  if ($v === false) {
    return $no;
  }
  return '<span class="ptsMtxVal' . ($muted ? ' ptsMtxValMuted' : '') . '">' . esc_html($v) . '</span>';
};
$ring = function ($n) use ($total) {
  return '<div class="ptsMtxRing"><svg viewBox="0 0 92 92" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle class="ptsMtxRingTrack" cx="46" cy="46" r="40"></circle><circle class="ptsMtxRingFill" cx="46" cy="46" r="40" style="--pts-ring:' . esc_attr(round(251.33 * (1 - $n / max(1, $total)), 2)) . '"></circle></svg>'
    . '<div class="ptsMtxRingLabel"><span class="ptsMtxRingNum" data-count="' . (int) $n . '">' . (int) $n . '</span><span class="ptsMtxRingOf">'
    /* translators: %d: number of features */
    . esc_html(sprintf(__('of %d', 'pricing-table-by-supsystic'), $total)) . '</span></div></div>';
};
?>
<div class="pts-pro-offer">
<section class="ptsMtxSection" id="pts-compare">
	<div class="ptsMtxTop">
		<div class="ptsMtxSectionInner">
			<div class="ptsSectionLabel"><?php esc_html_e('Free vs Pro', 'pricing-table-by-supsystic'); ?></div>
			<div class="ptsMtxSectionTitle"><?php esc_html_e('Free builds the table. Pro helps it sell.', 'pricing-table-by-supsystic'); ?></div>
			<div class="ptsMtxSectionSubtitle"><?php
   /* translators: %d: number of features */
   printf(esc_html__('%d capabilities, compared line by line.', 'pricing-table-by-supsystic'), (int) $total); ?></div>
			<div class="ptsMtxScore">
				<div class="ptsMtxPlan">
					<div class="ptsMtxPlanTop">
						<?php echo $ring($inFree); ?>
						<div>
							<div class="ptsMtxPlanName"><?php esc_html_e('Free', 'pricing-table-by-supsystic'); ?></div>
							<div class="ptsMtxPlanPrice">$0 <span><?php esc_html_e('forever', 'pricing-table-by-supsystic'); ?></span></div>
						</div>
					</div>
					<div class="ptsMtxPlanText"><?php esc_html_e('Unlimited tables, plans and rows, the visual builder with Undo, 35+ templates, the Monthly / Yearly switch, WooCommerce buttons and four phone layouts: everything you need to publish today. Nothing expires.', 'pricing-table-by-supsystic'); ?></div>
				</div>
				<div class="ptsMtxPlan ptsMtxPlanPro">
					<div class="ptsMtxPlanTop">
						<?php echo $ring($total); ?>
						<div>
							<div class="ptsMtxPlanName">Pro</div>
							<div class="ptsMtxPlanPrice"><?php
       /* translators: %s: price */
       printf(esc_html__('from %s', 'pricing-table-by-supsystic'), '$49'); ?> <span><?php esc_html_e('per year', 'pricing-table-by-supsystic'); ?></span></div>
							<div class="ptsMtxPlanPriceAlt"><span><?php esc_html_e('or', 'pricing-table-by-supsystic'); ?></span><b>$129</b><span><?php esc_html_e('lifetime', 'pricing-table-by-supsystic'); ?></span></div>
						</div>
					</div>
					<div class="ptsMtxPlanText"><?php esc_html_e('450+ premium templates, payment buttons, countdowns, the usage slider, live shop prices, plans by date or by visitor, effects and the views and clicks of every plan: the full toolkit, on every license tier.', 'pricing-table-by-supsystic'); ?></div>
					<a href="#pts-pricing" class="ptsBtnPrimary">&#32;<?php esc_html_e('View License Options', 'pricing-table-by-supsystic'); ?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clip-rule="evenodd"/></svg></a>
				</div>
			</div>
		</div>
	</div>
	<div class="ptsMtxBottom">
		<div class="ptsMtxSectionInner">
			<div class="ptsMtxTableWrap">
				<div class="ptsMtxControls">
					<div class="ptsMtxControlsTitle"><?php esc_html_e('Full feature comparison', 'pricing-table-by-supsystic'); ?></div>
					<div class="ptsMtxFilters" role="group" aria-label="<?php esc_attr_e('Filter the comparison', 'pricing-table-by-supsystic'); ?>">
						<button type="button" class="ptsMtxFilter ptsMtxFilterActive" data-pts-tier-filter="all"><?php
       /* translators: %d: number of items */
       printf(esc_html__('All %d', 'pricing-table-by-supsystic'), (int) $total); ?></button>
						<button type="button" class="ptsMtxFilter" data-pts-tier-filter="free"><?php
       /* translators: %d: number of features */
       printf(esc_html__('In Free (%d)', 'pricing-table-by-supsystic'), (int) $inFree); ?></button>
						<button type="button" class="ptsMtxFilter" data-pts-tier-filter="pro"><?php
       /* translators: %d: number of features */
       printf(esc_html__('Pro only (%d)', 'pricing-table-by-supsystic'), (int) ($total - $inFree)); ?></button>
					</div>
				</div>
				<div class="ptsMtxTable">
					<div class="ptsMtxRow ptsMtxHeadRow">
						<div class="ptsMtxCell ptsMtxCellFeature"><?php esc_html_e('Capability', 'pricing-table-by-supsystic'); ?></div>
						<div class="ptsMtxCell ptsMtxHeadPlan"><strong><?php esc_html_e('Free', 'pricing-table-by-supsystic'); ?></strong><span class="ptsMtxHeadPlanSub">wordpress.org</span></div>
						<div class="ptsMtxCell ptsMtxHeadPlan ptsMtxHeadPro"><strong>Pro</strong><span class="ptsMtxHeadPlanSub"><?php
       /* translators: %s: price; yr: year */
       printf(esc_html__('from %s/yr', 'pricing-table-by-supsystic'), '$49'); ?></span><span class="ptsMtxHeadPlanAlt"><?php
       /* translators: %s: price */
       printf(esc_html__('or %s lifetime', 'pricing-table-by-supsystic'), '$129'); ?></span></div>
					</div>
					<?php foreach ($groups as $g) {
       $n = count($g[2]);
       $f = count(array_filter($g[2], function ($row) {
         return $row[2] !== false;
       })); ?>
						<div class="ptsMtxGroup" data-pts-group>
							<div class="ptsMtxGroupName"><span class="ptsMtxGroupIcon"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor"><?php echo $g[1]; ?></svg></span>&#32;<?php echo esc_html($g[0]); ?></div>
							<div class="ptsMtxGroupMeter">
								<span class="ptsMtxGroupBar"><span class="ptsMtxGroupBarFill" style="width:<?php echo (int) round($f * 100 / $n); ?>%"></span></span>
								<span class="ptsMtxGroupCount<?php echo $f ? '' : ' ptsMtxGroupCountEmpty'; ?>"><b><?php echo (int) $f; ?></b>&#32;<?php
        /* translators: %d: total number of features in the group */
        printf(esc_html__('of %d in Free', 'pricing-table-by-supsystic'), (int) $n); ?></span>
							</div>
						</div>
						<?php foreach ($g[2] as $row) { ?>
							<div class="ptsMtxRow" data-pts-tier="<?php echo $row[2] !== false ? 'free' : 'pro'; ?>">
								<div class="ptsMtxCell ptsMtxCellFeature"><?php echo esc_html($row[0]); ?><?php if ($row[1] !== '') { ?><span class="ptsMtxHint"><?php echo esc_html($row[1]); ?></span><?php } ?></div>
								<div class="ptsMtxCell ptsMtxCellFree"><?php echo $cell($row[2], true); ?></div>
								<div class="ptsMtxCell ptsMtxCellPro"><?php echo $cell($row[3], false); ?></div>
							</div>
						<?php } ?>
					<?php
     } ?>
					<div class="ptsMtxEmpty" hidden><?php esc_html_e('No rows match this filter.', 'pricing-table-by-supsystic'); ?></div>
					<div class="ptsMtxRow ptsMtxFootRow">
						<div class="ptsMtxCell ptsMtxCellFeature"><?php esc_html_e('Start free, upgrade when a Pro row is the one you need.', 'pricing-table-by-supsystic'); ?></div>
						<div class="ptsMtxCell ptsMtxCellFree"></div>
						<div class="ptsMtxCell ptsMtxCellPro"><a href="#pts-pricing" class="ptsBtnPrimary"><?php esc_html_e('Get Pro →', 'pricing-table-by-supsystic'); ?></a></div>
					</div>
				</div>
			</div>
			<div class="ptsMtxNote">&#32;<?php
   /* translators: %d: number of features */
   echo wp_kses(sprintf(__('Every Pro license unlocks <b>all %d capabilities</b> — tiers differ only in how many sites they cover.', 'pricing-table-by-supsystic'), (int) $total), ['b' => []]); ?><br><?php esc_html_e('Pro is a superset of Free: nothing you build on the free version has to be rebuilt after upgrading.', 'pricing-table-by-supsystic'); ?></div>
		</div>
	</div>
</section>
<section class="ptsPrsSection" id="pts-pricing">
	<div class="ptsPrsSectionInner">
		<?php echo $this->pricing; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- built and escaped by sup_pr_render(). ?>
		<div class="ptsPrsIncluded">
			<div class="ptsPrsIncludedIcon"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z"/></svg></div>
			<div>
				<div class="ptsPrsIncludedTitle"><?php
    /* translators: %d: number of features */
    printf(esc_html__('Every tier unlocks the same %d capabilities', 'pricing-table-by-supsystic'), (int) $total); ?></div>
				<div class="ptsPrsIncludedText"><?php esc_html_e('Personal, Multi-site and Agency differ in one thing only: how many sites the licence covers. Nothing is held back for a higher plan: the premium templates, payment buttons, countdowns, the usage slider and the views and clicks are in all three.', 'pricing-table-by-supsystic'); ?></div>
			</div>
		</div>
	</div>
</section>
</div>
