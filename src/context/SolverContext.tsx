import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { type CubeColor } from '@/services/colorDetector';
import { type SolveStep } from '@/hooks/useSolvePlayback';

interface SolverContextType {
  scannedFaces: Record<string, CubeColor[]> | null;
  solution: { steps: SolveStep[]; totalMoves: number } | null;
  activeScanId: string | null;
  setScannedFaces: (faces: Record<string, CubeColor[]>) => void;
  setSolution: (solution: { steps: SolveStep[]; totalMoves: number }) => void;
  setActiveScanId: (id: string | null) => void;
  clearScanState: () => void;
}

const SolverContext = createContext<SolverContextType | undefined>(undefined);

export const SolverProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [scannedFaces, setScannedFacesState] = useState<Record<string, CubeColor[]> | null>(null);
  const [solution, setSolutionState] = useState<{ steps: SolveStep[]; totalMoves: number } | null>(null);
  const [activeScanId, setActiveScanIdState] = useState<string | null>(null);

  const setScannedFaces = useCallback((faces: Record<string, CubeColor[]>) => {
    setScannedFacesState(faces);
  }, []);

  const setSolution = useCallback((sol: { steps: SolveStep[]; totalMoves: number }) => {
    setSolutionState(sol);
  }, []);

  const setActiveScanId = useCallback((id: string | null) => {
    setActiveScanIdState(id);
  }, []);

  const clearScanState = useCallback(() => {
    setScannedFacesState(null);
    setSolutionState(null);
    setActiveScanIdState(null);
  }, []);

  const contextValue = useMemo(
    () => ({
      scannedFaces,
      solution,
      activeScanId,
      setScannedFaces,
      setSolution,
      setActiveScanId,
      clearScanState,
    }),
    [scannedFaces, solution, activeScanId, setScannedFaces, setSolution, setActiveScanId, clearScanState]
  );

  return (
    <SolverContext.Provider value={contextValue}>
      {children}
    </SolverContext.Provider>
  );
};

export const useSolver = () => {
  const context = useContext(SolverContext);
  if (!context) {
    throw new Error('useSolver must be called inside a SolverProvider wrapper.');
  }
  return context;
};
