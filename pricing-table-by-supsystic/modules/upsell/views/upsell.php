<?php
class upsellViewPts extends viewPts
{
  /**
   * The PRO features of Pricing Tables and the window of each one. The keys are used by data-pts-upsell.
   * @return array
   */
  public function getFeatures()
  {
    return [
      'templates' => [
        'icon' => 'fa-th-large',
        'chip' => __('450+ PRO templates', 'pricing-table-by-supsystic'),
        'title' => __('450+ more pricing table templates', 'pricing-table-by-supsystic'),
        'text' => __('Ready designs for hosting, SaaS, restaurants, agencies, teams and more. Pick one, type your prices and publish.', 'pricing-table-by-supsystic'),
        'points' => [
          __('450+ PRO templates on top of the 30+ free ones', 'pricing-table-by-supsystic'),
          __('Horizontal, comparison and team layouts', 'pricing-table-by-supsystic'),
          __('Switch a table to another template at any time', 'pricing-table-by-supsystic'),
          __('Every text, color, icon and button stays editable', 'pricing-table-by-supsystic'),
        ],
        'uses' => [__('Hosting & SaaS', 'pricing-table-by-supsystic'), __('Restaurants', 'pricing-table-by-supsystic'), __('Agencies', 'pricing-table-by-supsystic')],
      ],
      'toggle' => [
        'icon' => 'fa-toggle-on',
        'chip' => __('Switch: more options and styling', 'pricing-table-by-supsystic'),
        'title' => __('Make the switch your own', 'pricing-table-by-supsystic'),
        'text' => __('Three options and more, a list or radio buttons, and the switch in your own colours, shape, size and font. Free has a switch of two options in the look of the template.', 'pricing-table-by-supsystic'),
        'points' => [
          __('Three options and more: Monthly, Yearly, Lifetime', 'pricing-table-by-supsystic'),
          __('A drop-down list or radio buttons', 'pricing-table-by-supsystic'),
          __('Colours, rounding, size, font and spacing of the switch', 'pricing-table-by-supsystic'),
          __('Above or below the plans, on the left, centre or right', 'pricing-table-by-supsystic'),
          __('The "Save 20%" badge in your colours, beside or above the name', 'pricing-table-by-supsystic'),
          __('Payment buttons (PayPal, Stripe and more) for every option', 'pricing-table-by-supsystic'),
        ],
        'uses' => [__('Subscriptions', 'pricing-table-by-supsystic'), __('Memberships', 'pricing-table-by-supsystic'), __('Services', 'pricing-table-by-supsystic')],
      ],
      'schedule' => [
        'icon' => 'fa-calendar',
        'chip' => __('Scheduled columns', 'pricing-table-by-supsystic'),
        'title' => __('Show a plan only when you want', 'pricing-table-by-supsystic'),
        'text' => __('Give any column a show-from and a show-until date: a holiday offer appears on time and goes away on its own.', 'pricing-table-by-supsystic'),
        'points' => [
          __('A start and an end date for every column', 'pricing-table-by-supsystic'),
          __('Works on the live page while you are away', 'pricing-table-by-supsystic'),
          __('Prepare your offers in advance', 'pricing-table-by-supsystic'),
          __('The other columns stay as they are', 'pricing-table-by-supsystic'),
        ],
        'uses' => [__('Black Friday', 'pricing-table-by-supsystic'), __('Seasonal offers', 'pricing-table-by-supsystic'), __('Launch deals', 'pricing-table-by-supsystic')],
      ],
      'ajax' => [
        'icon' => 'fa-bolt',
        'chip' => __('Load on click', 'pricing-table-by-supsystic'),
        'title' => __('Load the table on click', 'pricing-table-by-supsystic'),
        'text' => __('The table waits behind its title and loads only when a visitor opens it, so long pages stay fast.', 'pricing-table-by-supsystic'),
        'points' => [
          __('The table name or your own title on the button', 'pricing-table-by-supsystic'),
          __('The table loads in place when it is clicked', 'pricing-table-by-supsystic'),
          __('A lighter first load of the page', 'pricing-table-by-supsystic'),
          __('Works with the shortcode on any page', 'pricing-table-by-supsystic'),
        ],
        'uses' => [__('Long pages', 'pricing-table-by-supsystic'), __('Several tables on a page', 'pricing-table-by-supsystic'), __('FAQ and docs', 'pricing-table-by-supsystic')],
      ],
      'access' => [
        'icon' => 'fa-users',
        'chip' => __('Access roles', 'pricing-table-by-supsystic'),
        'title' => __('Let your team edit the pricing tables', 'pricing-table-by-supsystic'),
        'text' => __('Choose the user roles that can open Pricing Tables in the admin area, not only administrators.', 'pricing-table-by-supsystic'),
        'points' => [
          __('Any WordPress role, custom roles too', 'pricing-table-by-supsystic'),
          __('Administrators always keep their access', 'pricing-table-by-supsystic'),
          __('Editors update prices without full admin rights', 'pricing-table-by-supsystic'),
        ],
        'uses' => [__('Agencies', 'pricing-table-by-supsystic'), __('Shops with a team', 'pricing-table-by-supsystic'), __('Client sites', 'pricing-table-by-supsystic')],
      ],
    ];
  }
  public function getWindows()
  {
    $this->assign('features', $this->getFeatures());
    $this->assign('upsell', $this->getModule());
    return parent::getContent('upsellWindows');
  }
}
