/**
 * Connectivity for presentation code. The state lives in infrastructure (the http
 * client feeds it), and boundaries keep module presentation from importing that
 * layer, so what screens and hooks may read is re-exported here.
 */
export {
  isOnline,
  subscribe as subscribeToConnectivity,
} from '@/shared/infrastructure/network/connectivity';
