import { Capacitor } from '@capacitor/core';
import { Purchases, LOG_LEVEL } from '@revenuecat/purchases-capacitor';
import type { PurchasesPackage, CustomerInfo } from '@revenuecat/purchases-capacitor';

const REVENUECAT_API_KEY = 'test_aDjoHkAZUdzrblhNwgtsLDzaUbH';

let isInitialized = false;

export async function initRevenueCat(userId?: string): Promise<void> {
  if (isInitialized) return;

  try {
    if (Capacitor.isNativePlatform()) {
      await Purchases.setLogLevel({ level: LOG_LEVEL.DEBUG });

      await Purchases.configure({
        apiKey: REVENUECAT_API_KEY,
        appUserID: userId || undefined,
      });

      isInitialized = true;
      console.log('RevenueCat initialized successfully');
    }
  } catch (error) {
    console.error('Failed to initialize RevenueCat:', error);
  }
}

export async function getOfferings(): Promise<PurchasesPackage[]> {
  try {
    if (!Capacitor.isNativePlatform()) {
      // Return mock data for web testing
      return [];
    }

    const offerings = await Purchases.getOfferings();

    if (offerings.current && offerings.current.availablePackages) {
      return offerings.current.availablePackages;
    }

    return [];
  } catch (error) {
    console.error('Failed to get offerings:', error);
    return [];
  }
}

export async function purchasePackage(pkg: PurchasesPackage): Promise<boolean> {
  try {
    if (!Capacitor.isNativePlatform()) {
      console.log('Purchases not available on web');
      return false;
    }

    const result = await Purchases.purchasePackage({ aPackage: pkg });
    return checkPremiumStatus(result.customerInfo);
  } catch (error: any) {
    if (error.userCancelled) {
      console.log('User cancelled purchase');
    } else {
      console.error('Purchase failed:', error);
    }
    return false;
  }
}

export async function restorePurchases(): Promise<boolean> {
  try {
    if (!Capacitor.isNativePlatform()) {
      return false;
    }

    const result = await Purchases.restorePurchases();
    return checkPremiumStatus(result.customerInfo);
  } catch (error) {
    console.error('Failed to restore purchases:', error);
    return false;
  }
}

export async function checkSubscriptionStatus(): Promise<boolean> {
  try {
    if (!Capacitor.isNativePlatform()) {
      // For web testing, return false (not subscribed)
      return false;
    }

    const result = await Purchases.getCustomerInfo();
    return checkPremiumStatus(result.customerInfo);
  } catch (error) {
    console.error('Failed to check subscription status:', error);
    return false;
  }
}

function checkPremiumStatus(customerInfo: CustomerInfo): boolean {
  // Check if user has active entitlement
  const entitlements = customerInfo.entitlements.active;
  return Object.keys(entitlements).length > 0 ||
         entitlements['pro'] !== undefined ||
         entitlements['premium'] !== undefined;
}

export async function identifyUser(userId: string): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Purchases.logIn({ appUserID: userId });
    }
  } catch (error) {
    console.error('Failed to identify user:', error);
  }
}

export async function logoutUser(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Purchases.logOut();
    }
  } catch (error) {
    console.error('Failed to logout user:', error);
  }
}
