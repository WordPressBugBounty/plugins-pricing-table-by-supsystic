<form id="ptsMailTestForm">
	<label>
		<?php _e('Send test email to', 'pricing-table-by-supsystic'); ?>
		<?php echo htmlPts::text('test_email', ['value' => $this->testEmail]); ?>
	</label>
	<?php echo htmlPts::hidden('mod', ['value' => 'mail']); ?>
	<?php echo htmlPts::hidden('action', ['value' => 'testEmail']); ?>
	<button class="button button-primary">
		<i class="fa fa-paper-plane"></i>
		<?php _e('Send test', 'pricing-table-by-supsystic'); ?>
	</button><br />
	<i><?php _e('This option allow you to check your server mail functionality', 'pricing-table-by-supsystic'); ?></i>
</form>
<div id="ptsMailTestResShell" style="display: none;">
	<?php _e('Did you received test email?', 'pricing-table-by-supsystic'); ?><br />
	<button class="ptsMailTestResBtn button button-primary" data-res="1">
		<i class="fa fa-check-square-o"></i>
		<?php _e('Yes! It work!', 'pricing-table-by-supsystic'); ?>
	</button>
	<button class="ptsMailTestResBtn button button-primary" data-res="0">
		<i class="fa fa-exclamation-triangle"></i>
		<?php _e('No, I need to contact my hosting provider with mail function issue.', 'pricing-table-by-supsystic'); ?>
	</button>
</div>
<div id="ptsMailTestResSuccess" style="display: none;">
	<?php _e('Great! Mail function was tested and working fine.', 'pricing-table-by-supsystic'); ?>
</div>
<div id="ptsMailTestResFail" style="display: none;">
	<?php _e('Bad, please contact your hosting provider and ask them to setup mail functionality on your server.', 'pricing-table-by-supsystic'); ?>
</div>
<div style="clear: both;"></div>
<form id="ptsMailSettingsForm">
	<table class="form-table" style="max-width: 450px;">
		<?php foreach ($this->options as $optKey => $opt) { ?>
			<?php
   $htmlType = isset($opt['html']) ? $opt['html'] : false;
   if (empty($htmlType)) {
     continue;
   }
   ?>
			<tr>
				<th scope="row" class="col-w-30perc">
					<?php echo $opt['label']; ?>
					<?php if (!empty($opt['changed_on'])) { ?>
						<br />
						<span class="description">
							<?php $opt['value'] ? printf(__('Turned On %s', 'pricing-table-by-supsystic'), datePts::_($opt['changed_on'])) : printf(__('Turned Off %s', 'pricing-table-by-supsystic'), datePts::_($opt['changed_on'])); ?>
						</span>
					<?php } ?>
				</th>
				<td class="col-w-10perc">
					<i class="fa fa-question supsystic-tooltip" title="<?php echo $opt['desc']; ?>"></i>
				</td>
				<td class="col-w-1perc">
					<?php echo htmlPts::$htmlType('opt_values[' . $optKey . ']', ['value' => $opt['value'], 'attrs' => 'data-optkey="' . $optKey . '"']); ?>
				</td>
				<td class="col-w-50perc">
					<div id="ptsFormOptDetails_<?php echo $optKey; ?>" class="ptsOptDetailsShell"></div>
				</td>
			</tr>
		<?php } ?>
	</table>
	<?php echo htmlPts::hidden('mod', ['value' => 'mail']); ?>
	<?php echo htmlPts::hidden('action', ['value' => 'saveOptions']); ?>
	<button class="button button-primary">
		<i class="fa fa-fw fa-save"></i>
		<?php _e('Save', 'pricing-table-by-supsystic'); ?>
	</button>
</form>


