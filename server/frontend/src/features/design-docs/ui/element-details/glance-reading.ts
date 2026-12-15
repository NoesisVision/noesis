import { createContext, useContext } from 'react';

export const GlanceReadingContext = createContext(false);

export const useGlanceReading = () => useContext(GlanceReadingContext);
