<?php
class optionsControllerPts extends controllerPts
{
  public function saveGroup()
  {
    $res = new responsePts();
    if ($this->getModel()->saveGroup(reqPts::get('post'))) {
      $res->addMessage(__('Done', 'pricing-table-by-supsystic'));
    } else {
      $res->pushError($this->getModel('options')->getErrors());
    }
    return $res->ajaxExec();
  }
  public function getPermissions()
  {
    return [
      PTS_USERLEVELS => [
        PTS_ADMIN => ['saveGroup'],
      ],
    ];
  }
}
