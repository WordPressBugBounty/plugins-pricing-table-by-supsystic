<section>
	<div class="supsystic-item supsystic-panel">
		<div id="containerWrapper">
			<ul id="ptsPagesTblNavBtnsShell" class="supsystic-bar-controls">
				<li>
					<a class="button button-primary" href="<?php echo esc_url($this->addNewLink); ?>">
						<i class="fa fa-fw fa-plus"></i>
						<?php _e('Add New Table', 'pricing-table-by-supsystic'); ?>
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
			<div id="ptsPagesTblNavShell" class="supsystic-tbl-pagination-shell"></div>
			<div style="clear: both;"></div>
			<hr />
			<table id="ptsPagesTbl"></table>
			<div id="ptsPagesTblNav"></div>
			<div id="ptsPagesTblEmptyMsg" style="display: none;">
				<h3><?php printf(__('You have no Tables for now. <a href="%s" style="font-style: italic;">Create</a> your First Table!', 'pricing-table-by-supsystic'), $this->addNewLink); ?></h3>
			</div>
		</div>
		<div style="clear: both;"></div>
	</div>
</section>
