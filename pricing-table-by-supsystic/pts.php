<?php

/**
 * Plugin Name: Pricing Table by Supsystic
 * Plugin URI: https://supsystic.com/plugins/pricing-tables/
 * Description: Responsive pricing tables and comparison tables with a drag-and-drop builder. Templates, badges, icons and buttons included.
 * Version: 1.17.0
 * Author: supsystic.com
 * Author URI: http://supsystic.com/
 * Text Domain: pricing-table-by-supsystic
 * Domain Path: /languages
 **/
/**
 * Base config constants and functions
 */
require_once dirname(__FILE__) . DIRECTORY_SEPARATOR . 'config.php';
require_once dirname(__FILE__) . DIRECTORY_SEPARATOR . 'functions.php';
/**
 * Connect all required core classes
 */
importClassPts('dbPts');
importClassPts('installerPts');
importClassPts('baseObjectPts');
importClassPts('modulePts');
importClassPts('modelPts');
importClassPts('viewPts');
importClassPts('controllerPts');
importClassPts('helperPts');
importClassPts('dispatcherPts');
importClassPts('fieldPts');
importClassPts('tablePts');
importClassPts('framePts');
importClassPts('reqPts');
importClassPts('uriPts');
importClassPts('htmlPts');
importClassPts('responsePts');
importClassPts('fieldAdapterPts');
importClassPts('validatorPts');
importClassPts('errorsPts');
importClassPts('utilsPts');
importClassPts('modInstallerPts');
importClassPts('installerDbUpdaterPts');
importClassPts('datePts');
// The plugin's languages: its own files first, the WordPress.org pack only for what they lack (classes/i18n.php)
importClassPts('i18nPts');
// The copy of every table kept before the update to the new builder, Restore / Delete in Settings (classes/backup.php)
importClassPts('backupPts');
// The template library: one data file per template in templates/ of Free and PRO (classes/tplLibrary.php)
importClassPts('tplLibraryPts');
/**
 * Check plugin version - maybe we need to update database
 */
installerPts::update();
/**
 * Start application
 */
framePts::_()->parseRoute();
framePts::_()->init();
framePts::_()->exec();

/**
 * WordPress widget "Pricing Tables by Supsystic" (modules/tables/widget.php). Registered here: the plugin's
 * modules start on init (priority 5), after widgets_init (init, priority 1) has already run.
 */
add_action('widgets_init', function () {
  if (!class_exists('ptsPricingTableWidget')) {
    require_once dirname(__FILE__) . DIRECTORY_SEPARATOR . 'modules' . DIRECTORY_SEPARATOR . 'tables' . DIRECTORY_SEPARATOR . 'widget.php';
  }
  register_widget('ptsPricingTableWidget');
});

/**
 * Spooky Sale banner on the plugin admin pages
 */
if (is_admin()) {
  require_once dirname(__FILE__) . DIRECTORY_SEPARATOR . 'promo' . DIRECTORY_SEPARATOR . 'spooky-sale.php';
  SupsysticSpookySale2026::register('tables-supsystic', plugin_dir_url(__FILE__) . 'promo/', [
    'proPid' => 6029,
    'proUrl' => 'https://supsystic.com/plugins/pricing-table/',
    'isPro' => function () {
      $promo = framePts::_()->getModule('supsystic_promo');
      return $promo && $promo->isPro();
    },
    'utmCampaign' => 'pricing-table',
  ]);
}

//var_dump(framePts::_()->getActivationErrors()); exit();
