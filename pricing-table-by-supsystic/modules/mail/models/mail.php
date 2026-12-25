<?php
class mailModelPts extends modelPts
{
  public function testEmail($email)
  {
    $email = trim($email);
    if (!empty($email)) {
      if ($this->getModule()->send($email, __('Test email functionslity', 'pricing-table-by-supsystic'), sprintf(__('This is test email for testing email functionality on your site, %s.', 'pricing-table-by-supsystic'), PTS_SITE_URL))) {
        return true;
      } else {
        $this->pushError($this->getModule()->getMailErrors());
      }
    } else {
      $this->pushError(__('Empty email address', 'pricing-table-by-supsystic'), 'test_email');
    }
    return false;
  }
}
