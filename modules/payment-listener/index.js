import { requireOptionalNativeModule } from 'expo';

// Null on web, iOS and Expo Go, where notifications can't be read.
export default requireOptionalNativeModule('PaymentListener');
