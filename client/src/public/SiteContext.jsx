import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';

const SiteContext = createContext({
  site: {},
  menus: { header: null, sidebar: null, footer: null },
  categories: [],
  loading: true,
  refresh: () => {},
});

export function SiteProvider({ children }) {
  const [data, setData] = useState({
    site: {},
    menus: { header: null, sidebar: null, footer: null },
    categories: [],
  });
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    return api
      .get('/public/site')
      .then((response) => setData(response.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const value = useMemo(() => ({ ...data, loading, refresh: load }), [data, loading]);

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite() {
  return useContext(SiteContext);
}
