<section>
	<div class="supsystic-item supsystic-panel">
		<h3 style="line-height: 30px;">
			<?php if ($this->changeFor) {
     printf(__('Change Template to any other from list below or <a class="button" href="%s">return to Table edit</a>', 'pricing-table-by-supsystic'), $this->editLink);
   } else {
     _e('Choose Table Template. You can change it later.', 'pricing-table-by-supsystic'); // Add here wording " You can change it later." after this will be really possible
   } ?>
		</h3>
		<hr />
		<div id="containerWrapper" style="width: 90%; margin: 40px auto;">
			<?php if (!$this->changeFor) { ?>
				<div class="supsystic-bar supsystic-sticky sticky-padd-next sticky-save-width sticky-base-width-auto">
					<form id="ptsCreateTableForm">
						<label>
							<h3 style="float: left; margin: 10px;"><?php _e('Table Name', 'pricing-table-by-supsystic'); ?>:</h3>
							<?php echo htmlPts::text('label', ['attrs' => 'style="float: left; width: 60%;"', 'required' => true]); ?>
						</label>
						<button class="button button-primary" style="margin-top: 1px;">
							<i class="fa fa-check"></i>
							<?php _e('Save', 'pricing-table-by-supsystic'); ?>
						</button>
						<?php echo htmlPts::hidden('original_id'); ?>
						<?php echo htmlPts::hidden('mod', ['value' => 'tables']); ?>
						<?php echo htmlPts::hidden('action', ['value' => 'createFromTpl']); ?>
                  <?php wp_nonce_field('pts_nonce', 'pts_nonce'); ?>
					</form>
					<div style="clear: both;"></div>
					<div id="ptsCreateTableMsg"></div>
				</div>
			<?php } ?>
			<div  class="table-list row">
				<?php foreach ($this->list as $table) { ?>
					<?php $isPromo = isset($table['promo']) && $table['promo']; ?>
					<?php $promoClass = $isPromo ? 'sup-promo' : ''; ?>
					<?php $promoUpsell = $isPromo && framePts::_()->getModule('upsell') ? ' data-pts-upsell="templates"' : ''; ?>
					<div class="supMd4 table-list-item preset <?php echo $promoClass; ?>" data-id="<?php echo $isPromo ? 0 : $table['id']; ?>"<?php echo $promoUpsell; ?>>
						<img src="<?php echo $table['img_url']; ?>" class="ptsTplPrevImg" />
						<?php if ($isPromo) { ?>
							<a href="<?php echo $table['promo_link']; ?>" target="_blank" class="button button-primary preset-select-btn <?php echo $promoClass; ?>"<?php echo $promoUpsell; ?>><?php _e('Get in PRO', 'pricing-table-by-supsystic'); ?></a>
						<?php } else { ?>
							<a href="#" class="button button-primary preset-select-btn" data-txt="<?php _e('Select', 'pricing-table-by-supsystic'); ?>" data-txt-active="<?php _e('Selected', 'pricing-table-by-supsystic'); ?>"><?php _e('Select', 'pricing-table-by-supsystic'); ?></a>
						<?php } ?>
						<div class="preset-overlay">
							<h3>
								<span class="ptsTplLabel"><?php echo $table['label']; ?></span><br />
							</h3>
							<?php if ($isPromo) { ?><span class="pts-tpl-pro"><i class="fa fa-diamond" aria-hidden="true"></i>PRO</span><?php } ?>
						</div>
					</div>
				<?php } ?>
				<div style="clear: both;"></div>
			</div>
		</div>
	</div>
</section>
<!--Change tpl wnd-->
<div id="ptsChangeTplWnd" title="<?php _e('Change Template', 'pricing-table-by-supsystic'); ?>" style="display: none;">
	<form id="ptsChangeTplForm">
		<?php _e('Are you sure want to change your current template - to ', 'pricing-table-by-supsystic'); ?><span id="ptsChangeTplNewLabel"></span>? <span style="color:red"><?php _e('All current changes will be permanently deleted including toggle mod.', 'pricing-table-by-supsystic'); ?></span>
		<?php echo htmlPts::hidden('id'); ?>
		<?php echo htmlPts::hidden('new_tpl_id'); ?>
		<?php echo htmlPts::hidden('mod', ['value' => 'tables']); ?>
		<?php echo htmlPts::hidden('action', ['value' => 'changeTpl']); ?>
      <?php wp_nonce_field('pts_nonce', 'pts_nonce'); ?>
	</form>
	<div id="ptsChangeTplMsg"></div>
</div>
<!---->
