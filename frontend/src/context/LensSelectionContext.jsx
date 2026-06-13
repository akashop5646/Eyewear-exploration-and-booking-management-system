/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useMemo, useState } from "react";

const STORAGE_KEY = "luminar_lens_selection";

const getEmptyPowerDetails = () => ({
  rightEyeOD: { sph: "", cyl: "", axis: "", add: "" },
  leftEyeOS: { sph: "", cyl: "", axis: "", add: "" },
});

const DEFAULT_SELECTION = {
  lensCategory: "Frame Only",
  lensCoating: "None",
  prescriptionMethod: "N/A",
  powerDetails: getEmptyPowerDetails(),
  prescriptionFileUrl: "",
  prescriptionFileName: "",
};

const LensSelectionContext = createContext(null);

const readStoredSelection = () => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SELECTION;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SELECTION,
      ...parsed,
      powerDetails: {
        ...getEmptyPowerDetails(),
        ...(parsed?.powerDetails || {}),
      },
    };
  } catch {
    return DEFAULT_SELECTION;
  }
};

export const LensSelectionProvider = ({ children }) => {
  const [lensSelection, setLensSelectionState] = useState(readStoredSelection);
  const [prescriptionFile, setPrescriptionFile] = useState(null);

  const setLensSelection = (payload) => {
    const nextValue = {
      ...DEFAULT_SELECTION,
      ...payload,
      powerDetails: {
        ...getEmptyPowerDetails(),
        ...(payload?.powerDetails || {}),
      },
    };

    setLensSelectionState(nextValue);

    const serializable = {
      ...nextValue,
      prescriptionFileName: payload?.prescriptionFileName || "",
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  };

  const clearLensSelection = () => {
    setLensSelectionState(DEFAULT_SELECTION);
    setPrescriptionFile(null);
    sessionStorage.removeItem(STORAGE_KEY);
  };

  const value = useMemo(
    () => ({
      lensSelection,
      setLensSelection,
      clearLensSelection,
      prescriptionFile,
      setPrescriptionFile,
    }),
    [lensSelection, prescriptionFile],
  );

  return (
    <LensSelectionContext.Provider value={value}>
      {children}
    </LensSelectionContext.Provider>
  );
};

export const useLensSelection = () => {
  const context = useContext(LensSelectionContext);
  if (!context) {
    throw new Error("useLensSelection must be used within LensSelectionProvider");
  }
  return context;
};
