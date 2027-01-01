<?php
// The top bar of every page: where the page is, the current page as text (the light / dark switch is put after it)
$countBreadcrumbs = count($this->breadcrumbsList); ?>
<nav id="supsystic-breadcrumbs" class="supsystic-breadcrumbs <?php dispatcherPts::doAction('adminBreadcrumbsClassAdd'); ?>">
	<?php dispatcherPts::doAction('beforeAdminBreadcrumbs'); ?>
	<?php foreach ($this->breadcrumbsList as $i => $crumb) { ?>
		<?php if ($i < $countBreadcrumbs - 1) { ?>
			<a class="supsystic-breadcrumb-el" href="<?php echo $crumb['url']; ?>"><?php echo $crumb['label']; ?></a><i class="fa fa-angle-right" aria-hidden="true"></i>
		<?php } else { ?>
			<span class="supsystic-breadcrumb-el" aria-current="page"><?php echo $crumb['label']; ?></span>
		<?php } ?>
	<?php } ?>
	<?php dispatcherPts::doAction('afterAdminBreadcrumbs'); ?>
</nav>
