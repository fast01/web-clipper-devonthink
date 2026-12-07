import { Form } from '@ant-design/compatible';
import '@ant-design/compatible/assets/index.less';
import { FormComponentProps } from '@ant-design/compatible/lib/form';
import { Input, Radio } from 'antd';
import React, { Component, Fragment } from 'react';
import { DevonThinkFormConfig } from './interface';

interface Props {
  info?: DevonThinkFormConfig;
}

export default class extends Component<Props & FormComponentProps> {
  render() {
    const {
      form: { getFieldDecorator },
      info,
    } = this.props;
    const initData: Partial<DevonThinkFormConfig> = info || {};
    return (
      <Fragment>
        <Form.Item label="Display name">
          {getFieldDecorator('label', {
            initialValue: initData.label || '',
          })(
            <Input placeholder="e.g. DEVONthink MD / DEVONthink HTML (blank = auto)" />
          )}
        </Form.Item>
        <Form.Item label="Format">
          {getFieldDecorator('format', {
            initialValue: initData.format || 'markdown',
          })(
            <Radio.Group>
              <Radio value="markdown">Markdown (.md)</Radio>
              <Radio value="html">HTML (.html)</Radio>
            </Radio.Group>
          )}
        </Form.Item>
        <Form.Item label="Destination group">
          {getFieldDecorator('destination', {
            initialValue: initData.destination || '',
          })(
            <Input placeholder="Group UUID or x-devonthink-item:// link (empty = Inbox)" />
          )}
        </Form.Item>
        <Form.Item label="Tags">
          {getFieldDecorator('tags', {
            initialValue: initData.tags || '',
          })(<Input placeholder="comma,separated,tags" />)}
        </Form.Item>
      </Fragment>
    );
  }
}
