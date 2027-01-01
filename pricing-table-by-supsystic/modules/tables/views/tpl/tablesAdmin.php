<?php
// The pages of the list, as in the list of Photo Gallery: "1–10 / 37", the arrows, the numbers of the pages and how
// many tables a page shows (admin.tables.list.js fills it and keeps the two bars, over and under the list, in step)
$ptsPager = function () {
	?>
	<div class="pts-pager" data-pts-pager hidden>
		<span class="pts-pager-info" aria-live="polite"></span>
		<span class="pts-pager-controls">
			<button type="button" class="pts-page-btn" data-pts-page="prev" title="<?php esc_attr_e('Previous', 'pricing-table-by-supsystic'); ?>" aria-label="<?php esc_attr_e('Previous', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-angle-left" aria-hidden="true"></i></button>
			<span class="pts-page-numbers"></span>
			<button type="button" class="pts-page-btn" data-pts-page="next" title="<?php esc_attr_e('Next', 'pricing-table-by-supsystic'); ?>" aria-label="<?php esc_attr_e('Next', 'pricing-table-by-supsystic'); ?>"><i class="fa fa-angle-right" aria-hidden="true"></i></button>
			<select class="pts-per-page" aria-label="<?php esc_attr_e('Tables per page', 'pricing-table-by-supsystic'); ?>">
				<option value="10" selected>10</option>
				<option value="20">20</option>
				<option value="50">50</option>
				<option value="100">100</option>
			</select>
		</span>
	</div>
	<?php
};
?>
<section>
	<div class="supsystic-item supsystic-panel">
		<div id="containerWrapper">
			<div class="pts-list-bar">
				<ul id="ptsPagesTblNavBtnsShell" class="supsystic-bar-controls">
					<li>
						<a class="button button-primary" href="<?php echo esc_url($this->addNewLink); ?>">
							<i class="fa fa-fw fa-plus"></i>
							<?php _e('Add new', 'pricing-table-by-supsystic'); ?>
						</a>
					</li>
					<li title="<?php _e('Delete selected', 'pricing-table-by-supsystic'); ?>">
						<button class="button" id="ptsPagesRemoveGroupBtn" disabled data-toolbar-button>
							<i class="fa fa-fw fa-trash-o"></i>
							<?php _e('Delete selected', 'pricing-table-by-supsystic'); ?>
						</button>
					</li>
					<li title="<?php _e('Search', 'pricing-table-by-supsystic'); ?>">
						<input id="ptsPagesTblSearchTxt" type="text" name="tbl_search" placeholder="<?php _e('Search', 'pricing-table-by-supsystic'); ?>">
					</li>
				</ul>
				<?php $ptsPager(); ?>
			</div>
			<table id="ptsPagesTbl"></table>
			<div id="ptsPagesTblNav" class="pts-grid-pager-off"></div>
			<div id="ptsPagesTblEmptyMsg" style="display: none;">
				<h3><?php printf(__('You have no Tables for now. <a href="%s" style="font-style: italic;">Create</a> your First Table!', 'pricing-table-by-supsystic'), $this->addNewLink); ?></h3>
			</div>
			<?php // The same actions under the list, so a long page needs no scroll back (shown when the page is long) ?>
			<div class="pts-list-bar pts-list-bar--bottom" hidden>
				<ul class="supsystic-bar-controls">
					<li>
						<a class="button button-primary" href="<?php echo esc_url($this->addNewLink); ?>">
							<i class="fa fa-fw fa-plus"></i>
							<?php _e('Add new', 'pricing-table-by-supsystic'); ?>
						</a>
					</li>
					<li>
						<button type="button" class="button" data-pts-proxy="#ptsPagesRemoveGroupBtn" disabled>
							<i class="fa fa-fw fa-trash-o"></i>
							<?php _e('Delete selected', 'pricing-table-by-supsystic'); ?>
						</button>
					</li>
				</ul>
				<?php $ptsPager(); ?>
			</div>
		</div>
		<div style="clear: both;"></div>
	</div>
</section>
