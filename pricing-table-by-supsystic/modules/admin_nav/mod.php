<?php
class admin_navPts extends modulePts
{
  public function getBreadcrumbsList()
  {
    // The top bar names the page as Photo Gallery does: "Pricing Tables" on the list of tables, "Pricing Tables >
    // Section" on the other pages (the list is not repeated between them); the product name is not translated
    $res = [
      [
        'label' => 'Pricing Tables',
        'url' => framePts::_()->getModule('options')->getTabUrl('tables'),
      ],
    ];
    $activeTab = framePts::_()->getModule('options')->getActiveTab();
    if (!empty($activeTab) && $activeTab != 'main_page' && $activeTab != 'tables') {
      $tabs = framePts::_()->getModule('options')->getTabs();
      if (!empty($tabs) && isset($tabs[$activeTab])) {
        if (isset($tabs[$activeTab]['add_bread']) && !empty($tabs[$activeTab]['add_bread'])) {
          if (!is_array($tabs[$activeTab]['add_bread'])) {
            $tabs[$activeTab]['add_bread'] = [$tabs[$activeTab]['add_bread']];
          }
          foreach ($tabs[$activeTab]['add_bread'] as $addForBread) {
            if ($addForBread === 'tables' || !isset($tabs[$addForBread])) {
              continue;
            }
            $res[] = [
              'label' => $tabs[$addForBread]['label'],
              'url' => $tabs[$addForBread]['url'],
            ];
          }
        }
        if ($activeTab == 'popup_edit') {
          $id = (int) reqPts::getVar('id', 'get');
          if ($id) {
            $tabs[$activeTab]['url'] .= '&id=' . $id;
          }
        }
        $res[] = [
          'label' => $tabs[$activeTab]['label'],
          'url' => $tabs[$activeTab]['url'],
        ];
        if ($activeTab == 'statistics') {
          $statTabs = framePts::_()->getModule('statistics')->getStatTabs();
          $currentStatTab = framePts::_()->getModule('statistics')->getCurrentStatTab();
          if (isset($statTabs[$currentStatTab])) {
            $res[] = [
              'label' => $statTabs[$currentStatTab]['label'],
              'url' => $statTabs[$currentStatTab]['url'],
            ];
          }
        }
      }
    }
    return $res;
  }
}
