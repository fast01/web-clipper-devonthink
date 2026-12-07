import localeService from '@/common/locales';
import { ServiceMeta } from './../interface';
import Service from './service';
import Form from './form';

export default (): ServiceMeta => {
  return {
    name: localeService.format({
      id: 'backend.services.devonthink.name',
      defaultMessage: 'DEVONthink',
    }),
    form: Form,
    icon: 'https://www.devontechnologies.com/favicon.ico',
    type: 'devonthink',
    service: Service,
    homePage: 'https://www.devontechnologies.com/apps/devonthink',
  };
};
