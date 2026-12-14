/**
 * Communication retry handler strategies
 */
export enum CommunicationRetryHandler {
  IMMEDIATE = 'immediate',
  EXPONENTIAL_BACKOFF = 'exponential_backoff',
  DAILY = 'daily',
}

export type CommunicationRetryHandlerType = `${CommunicationRetryHandler}`;
