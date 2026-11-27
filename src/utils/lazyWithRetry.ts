import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/**
 * Wraps React.lazy with an automatic single retry after a brief delay so
 * transient network hiccups or post-deploy chunk transitions do not cause a blank screen.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer();
    } catch (firstError) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      try {
        return await importer();
      } catch {
        throw firstError;
      }
    }
  });
}
