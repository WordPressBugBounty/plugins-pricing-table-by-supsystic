<?php
/*
 * Pricing Tables Free vs Pricing Tables PRO on the Overview, shown only while PRO is not active (the look of the
 * comparison of the other Supsystic overviews: a dark card, the rows, one Get PRO button). Pricing Tables is sold on its
 * own (the user, 2026-12-25). Only what is true of 1.15.0; counts as N+ (rounded down). The button is the PRO link of
 * the plugin ($proUrl of overviewTabContent.php).
 */
$yes = '<i class="fa fa-check" aria-label="' . esc_attr__('Yes', 'pricing-table-by-supsystic') . '"></i>';
$no = '<i class="fa fa-minus" aria-label="' . esc_attr__('No', 'pricing-table-by-supsystic') . '"></i>';
// Where a long name may break in a narrow column (phones): Woo-Commerce, WordPress.|org; nothing changes where it fits
$soft = function ($html) {
  return str_replace(['WooCommerce', 'WordPress.org'], ['Woo&shy;Commerce', 'WordPress<wbr>.org'], $html);
};
$compare = [
  [__('Visual builder with undo, previews for every device and Edit HTML / CSS', 'pricing-table-by-supsystic'), $yes, $yes],
  [__('Tables, plans and rows', 'pricing-table-by-supsystic'), __('Unlimited', 'pricing-table-by-supsystic'), __('Unlimited', 'pricing-table-by-supsystic')],
  [__('Templates', 'pricing-table-by-supsystic'), '7', '50+'],
  [__('Featured plan, badges, prices with the old price, ratings, tooltips, merged cells', 'pricing-table-by-supsystic'), $yes, $yes],
  [__('Phone layouts: stack, swipe, labels or tabs', 'pricing-table-by-supsystic'), $yes, $yes],
  [__('Gutenberg block, Elementor widget and shortcode', 'pricing-table-by-supsystic'), $yes, $yes],
  [__('Monthly / yearly switch', 'pricing-table-by-supsystic'), __('Two options in the look of the template, "Save %" badge', 'pricing-table-by-supsystic'), __('Any number of options, buttons, radio or a list, styled your way', 'pricing-table-by-supsystic')],
  [__('Payment buttons', 'pricing-table-by-supsystic'), 'WooCommerce', 'WooCommerce, PayPal, Stripe (Link), Paddle, Gumroad, Mollie'],
  [__('Countdowns and plans shown between two dates', 'pricing-table-by-supsystic'), $no, $yes],
  [__('Usage slider and live WooCommerce prices', 'pricing-table-by-supsystic'), $no, $yes],
  [__('Plans for logged-in visitors, guests or visitors with a link', 'pricing-table-by-supsystic'), $no, $yes],
  [__('Sticky header, groups of rows, entrance animations, progress bars and circles', 'pricing-table-by-supsystic'), $no, $yes],
  [__('Views and clicks of every plan', 'pricing-table-by-supsystic'), $no, $yes],
  [__('Your own templates, load on click, access for other roles', 'pricing-table-by-supsystic'), $no, $yes],
];
?>
<div id="pts-compare" class="pts-offer">
	<div class="pts-offer-head">
		<span class="pts-offer-label"><?php esc_html_e('Pricing Tables Free vs PRO', 'pricing-table-by-supsystic'); ?></span>
		<h2><?php echo wp_kses_post(__('Free builds the table. <em>PRO helps it sell.</em>', 'pricing-table-by-supsystic')); ?></h2>
		<p><?php esc_html_e('Free has no limits on tables, plans or rows. PRO adds the templates and the tools of a pricing page that sells, in the same builder.', 'pricing-table-by-supsystic'); ?></p>
	</div>
	<div class="pts-cmp" role="table" aria-label="<?php esc_attr_e('Pricing Tables Free vs PRO', 'pricing-table-by-supsystic'); ?>">
		<div class="pts-cmp-row is-head" role="row">
			<span role="columnheader"></span>
			<span role="columnheader">Pricing Tables <small><?php echo $soft(esc_html__('free on WordPress.org', 'pricing-table-by-supsystic')); ?></small></span>
			<span role="columnheader" class="is-dt">Pricing Tables PRO <small><?php esc_html_e('everything in Free, and more', 'pricing-table-by-supsystic'); ?></small></span>
		</div>
		<?php foreach ($compare as $row) { ?>
			<div class="pts-cmp-row" role="row">
				<span role="rowheader"><?php echo esc_html($row[0]); ?></span>
				<span role="cell"><?php echo strpos($row[1], '<i') === 0 ? $row[1] : $soft(esc_html($row[1])); ?></span>
				<span role="cell" class="is-dt"><?php echo strpos($row[2], '<i') === 0 ? $row[2] : $soft(esc_html($row[2])); ?></span>
			</div>
		<?php } ?>
	</div>
	<div class="pts-offer-move">
		<a class="button button-primary button-hero pts-overview-upgrade-cta" href="<?php echo esc_url($proUrl); ?>" target="_blank" rel="noopener"><i class="fa fa-star"></i> <?php esc_html_e('Get Pricing Tables PRO', 'pricing-table-by-supsystic'); ?></a>
		<span><?php esc_html_e('Your tables, settings and shortcodes stay as they are when you add PRO.', 'pricing-table-by-supsystic'); ?></span>
	</div>
</div>
