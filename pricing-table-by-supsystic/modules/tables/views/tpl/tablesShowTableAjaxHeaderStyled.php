<?php
/**
 * "Header first, table on click" with the look set in the builder (Main → Loading): the header is a button (Enter /
 * Space, aria-expanded; frontend.pro.tables.js opens it), its css scoped by ptsTah-<table id>. Without a look the
 * old tablesShowTableAjaxHeader.php is used, byte for byte.
 */
$ptsId = (int) $this->table['id'];
$ptsLook = $this->look;
$ptsIcon = $ptsLook['icon'] === 'none' ? '' : '<span class="ptsToggleHeaderIcon" aria-hidden="true"><i class="fa ptsInputShell ' . ($ptsLook['icon'] === 'arrow' ? 'fa-chevron-down' : 'fa-plus') . '"></i></span>';
?>
<div class="ptsToggleAjax ptsTahStyled ptsTah-<?php echo $ptsId; ?>" data-pts-id="<?php echo $ptsId; ?>">
<style><?php echo $ptsLook['css']; ?></style>
	<div class="ptsToggleAjaxHeader" data-pts-id="<?php echo $ptsId; ?>" data-pts-look="1" data-icon="<?php echo esc_attr($ptsLook['icon']); ?>" data-icon-open="<?php echo esc_attr($ptsLook['open']); ?>" role="button" tabindex="0" aria-expanded="false"><?php echo $ptsIcon; ?><span class="ptsToggleHeaderText"><span class="ptsToggleHeaderLabel"><?php echo $this->title; ?></span><?php if ($ptsLook['text'] !== '') { ?><span class="ptsToggleHeaderSub"><?php echo esc_html($ptsLook['text']); ?></span><?php } ?></span></div>
	<div class="ptsToggleAjaxContent" data-pts-id="<?php echo $ptsId; ?>"></div>
</div>
