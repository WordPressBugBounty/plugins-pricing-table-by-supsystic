<?php
class mailPts extends modulePts
{
  public function init()
  {
    parent::init();
    //dispatcherPts::addFilter('optionsDefine', array($this, 'addOptions'));
  }
  public function send($to, $subject, $message, $fromName = '', $fromEmail = '', $replyToName = '', $replyToEmail = '', $additionalHeaders = null, $additionalParameters = null)
  {
    $headersArr = [];
    $eol = "\r\n";
    if (!empty($fromName) && !empty($fromEmail)) {
      $headersArr[] = 'From: ' . $fromName . ' <' . $fromEmail . '>';
    }
    if (!empty($replyToName) && !empty($replyToEmail)) {
      $headersArr[] = 'Reply-To: ' . $replyToName . ' <' . $replyToEmail . '>';
    }
    if (!function_exists('wp_mail')) {
      framePts::_()->loadPlugins();
    }
    add_filter('wp_mail_content_type', [$this, 'mailContentType']);
    $result = wp_mail($to, $subject, $message, implode($eol, $headersArr));
    remove_filter('wp_mail_content_type', [$this, 'mailContentType']);
    return $result;
  }
  public function getMailErrors()
  {
    global $ts_mail_errors;
    $ts_mail_errors = [];
    if (!isset($ts_mail_errors)) {
      $ts_mail_errors = [];
    }
    if (empty($ts_mail_errors)) {
      $ts_mail_errors[] = __('Can not send email - problem with send server', 'pricing-table-by-supsystic');
    }
    return $ts_mail_errors;
  }
  public function mailContentType($contentType)
  {
    $contentType = 'text/html';
    return $contentType;
  }
  public function getTabContent()
  {
    return $this->getView()->getTabContent();
  }
  public function addOptions($opts)
  {
    $opts[$this->getCode()] = [
      'label' => __('Mail', 'pricing-table-by-supsystic'),
      'opts' => [
        'mail_function_work' => [
          'label' => __('Mail function tested and work', 'pricing-table-by-supsystic'),
          'desc' => '',
        ],
        'notify_email' => [
          'label' => __('Notify Email', 'pricing-table-by-supsystic'),
          'desc' => __('Email address used for all email notifications from plugin', 'pricing-table-by-supsystic'),
          'html' => 'text',
          'def' => get_option('admin_email'),
        ],
      ],
    ];
    return $opts;
  }
}
