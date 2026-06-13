import { useMemo, useState } from "react";
import SmoothModal from "./SmoothModal";

const EMPTY_POWER_DETAILS = {
  rightEyeOD: { sph: "", cyl: "", axis: "", add: "" },
  leftEyeOS: { sph: "", cyl: "", axis: "", add: "" },
};

const LENS_CATEGORIES = [
  "Frame Only",
  "Zero Power",
  "Single Vision",
  "Bifocal/Progressive",
];

const LENS_COATINGS = ["Standard", "Anti-Glare", "Blue Cut"];

const PRESCRIPTION_METHODS = [
  "Test at Store",
  "Enter Manually",
  "Upload Prescription",
];

const LensSelectionModal = ({ isOpen, onClose, onConfirm }) => {
  const [lensCategory, setLensCategory] = useState("Frame Only");
  const [lensCoating, setLensCoating] = useState("Standard");
  const [prescriptionMethod, setPrescriptionMethod] = useState("Test at Store");
  const [powerDetails, setPowerDetails] = useState(EMPTY_POWER_DETAILS);
  const [prescriptionFile, setPrescriptionFile] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);

  const steps = useMemo(() => {
    if (lensCategory === "Frame Only") {
      return ["Lens Category", "Confirm"];
    }

    if (prescriptionMethod === "Test at Store") {
      return ["Lens Category", "Lens Coating", "Prescription Method", "Confirm"];
    }

    return [
      "Lens Category",
      "Lens Coating",
      "Prescription Method",
      "Prescription Details",
      "Confirm",
    ];
  }, [lensCategory, prescriptionMethod]);

  const activeStepIndex = Math.min(stepIndex, steps.length - 1);
  const activeStep = steps[activeStepIndex];
  const isLastStep = activeStepIndex === steps.length - 1;
  const showDetailsStep =
    lensCategory !== "Frame Only" &&
    (prescriptionMethod === "Enter Manually" || prescriptionMethod === "Upload Prescription") &&
    activeStep === "Prescription Details";

  const canProceed = useMemo(() => {
    const currentStep = steps[activeStepIndex];

    if (currentStep === "Prescription Details" && prescriptionMethod === "Upload Prescription") {
      return Boolean(prescriptionFile);
    }

    return true;
  }, [steps, activeStepIndex, prescriptionMethod, prescriptionFile]);

  const updatePower = (eye, field, value) => {
    setPowerDetails((prev) => ({
      ...prev,
      [eye]: {
        ...prev[eye],
        [field]: value,
      },
    }));
  };

  const handleConfirm = () => {
    const payload = {
      lensCategory,
      lensCoating: lensCategory === "Frame Only" ? "None" : lensCoating,
      prescriptionMethod: lensCategory === "Frame Only" ? "N/A" : prescriptionMethod,
      powerDetails:
        prescriptionMethod === "Enter Manually" ? powerDetails : EMPTY_POWER_DETAILS,
      prescriptionFile,
      prescriptionFileName: prescriptionFile?.name || "",
      prescriptionFileUrl: "",
    };

    onConfirm(payload);
  };

  return (
    <SmoothModal isOpen={isOpen} onClose={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl border border-gray-100">
        <div className="px-5 py-4 border-b border-gray-100 bg-gradient-to-r from-primary/10 to-transparent">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-gray-900">Customize Your Lens</h3>
              <p className="text-sm text-gray-600">Step {activeStepIndex + 1} of {steps.length}: {activeStep}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full border border-gray-200 hover:bg-gray-50 flex items-center justify-center"
              aria-label="Close lens selection modal"
            >
              <span className="material-symbols-outlined text-gray-600">close</span>
            </button>
          </div>

          <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
            {steps.map((step, idx) => (
              <div
                key={step}
                className={`h-1.5 rounded-full transition-all ${idx <= activeStepIndex ? "bg-primary" : "bg-gray-200"}`}
                title={step}
              />
            ))}
          </div>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto max-h-[60vh]">
          {activeStep === "Lens Category" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {LENS_CATEGORIES.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setLensCategory(option)}
                  className={`text-left p-4 rounded-xl border-2 transition-all ${
                    lensCategory === option
                      ? "border-primary bg-primary/10"
                      : "border-gray-200 hover:border-primary/40 hover:bg-gray-50"
                  }`}
                >
                  <p className="font-semibold text-gray-900">{option}</p>
                </button>
              ))}
            </div>
          )}

          {activeStep === "Lens Coating" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {LENS_COATINGS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setLensCoating(option)}
                  className={`p-4 rounded-xl border-2 font-semibold transition-all ${
                    lensCoating === option
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-gray-200 text-gray-700 hover:border-primary/40 hover:bg-gray-50"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          )}

          {activeStep === "Prescription Method" && (
            <div className="space-y-3">
              {PRESCRIPTION_METHODS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setPrescriptionMethod(option)}
                  className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                    prescriptionMethod === option
                      ? "border-primary bg-primary/10"
                      : "border-gray-200 hover:border-primary/40 hover:bg-gray-50"
                  }`}
                >
                  <p className="font-semibold text-gray-900">{option}</p>
                </button>
              ))}
            </div>
          )}

          {showDetailsStep && prescriptionMethod === "Enter Manually" && (
            <div className="space-y-4">
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                <h4 className="text-sm font-bold text-gray-700 mb-3 uppercase tracking-wide">Right Eye (OD)</h4>
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" placeholder="SPH" className="border p-2 rounded-lg" value={powerDetails.rightEyeOD.sph} onChange={(e) => updatePower("rightEyeOD", "sph", e.target.value)} />
                  <input type="text" placeholder="CYL" className="border p-2 rounded-lg" value={powerDetails.rightEyeOD.cyl} onChange={(e) => updatePower("rightEyeOD", "cyl", e.target.value)} />
                  <input type="text" placeholder="AXIS" className="border p-2 rounded-lg" value={powerDetails.rightEyeOD.axis} onChange={(e) => updatePower("rightEyeOD", "axis", e.target.value)} />
                  <input type="text" placeholder="ADD" className="border p-2 rounded-lg" value={powerDetails.rightEyeOD.add} onChange={(e) => updatePower("rightEyeOD", "add", e.target.value)} />
                </div>
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                <h4 className="text-sm font-bold text-gray-700 mb-3 uppercase tracking-wide">Left Eye (OS)</h4>
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" placeholder="SPH" className="border p-2 rounded-lg" value={powerDetails.leftEyeOS.sph} onChange={(e) => updatePower("leftEyeOS", "sph", e.target.value)} />
                  <input type="text" placeholder="CYL" className="border p-2 rounded-lg" value={powerDetails.leftEyeOS.cyl} onChange={(e) => updatePower("leftEyeOS", "cyl", e.target.value)} />
                  <input type="text" placeholder="AXIS" className="border p-2 rounded-lg" value={powerDetails.leftEyeOS.axis} onChange={(e) => updatePower("leftEyeOS", "axis", e.target.value)} />
                  <input type="text" placeholder="ADD" className="border p-2 rounded-lg" value={powerDetails.leftEyeOS.add} onChange={(e) => updatePower("leftEyeOS", "add", e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {showDetailsStep && prescriptionMethod === "Upload Prescription" && (
            <div className="border-2 border-dashed border-primary/40 rounded-2xl p-6 bg-primary/5">
              <label className="block text-sm font-semibold text-gray-800 mb-2">Upload Prescription (Image/PDF)</label>
              <input
                type="file"
                accept="image/*,.pdf"
                className="w-full border border-gray-200 bg-white p-2 rounded-lg"
                onChange={(e) => setPrescriptionFile(e.target.files?.[0] || null)}
              />
              <p className="text-xs text-gray-500 mt-2">
                {prescriptionFile ? `Selected: ${prescriptionFile.name}` : "Accepted formats: JPG, PNG, PDF"}
              </p>
            </div>
          )}

          {activeStep === "Confirm" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                <p className="text-sm text-gray-600">Lens Category</p>
                <p className="font-semibold text-gray-900">{lensCategory}</p>
              </div>

              {lensCategory !== "Frame Only" && (
                <>
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                    <p className="text-sm text-gray-600">Lens Coating</p>
                    <p className="font-semibold text-gray-900">{lensCoating}</p>
                  </div>

                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                    <p className="text-sm text-gray-600">Prescription Method</p>
                    <p className="font-semibold text-gray-900">{prescriptionMethod}</p>
                    {prescriptionMethod === "Upload Prescription" && prescriptionFile && (
                      <p className="text-xs text-gray-500 mt-1">{prescriptionFile.name}</p>
                    )}
                  </div>
                </>
              )}

              {lensCategory !== "Frame Only" && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200">
                  <p className="text-sm font-semibold text-red-700">
                    Please confirm your prescription details are correct.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-gray-100 bg-white flex gap-3">
          <button
            type="button"
            onClick={activeStepIndex === 0 ? onClose : () => setStepIndex(Math.max(0, activeStepIndex - 1))}
            className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-700 font-semibold hover:bg-gray-50"
          >
            {activeStepIndex === 0 ? "Cancel" : "Back"}
          </button>

          {isLastStep ? (
            <button
              type="button"
              onClick={handleConfirm}
              className="flex-1 py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary/90"
            >
              Confirm & Continue
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIndex(Math.min(steps.length - 1, activeStepIndex + 1))}
              disabled={!canProceed}
              className="flex-1 py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary/90 disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              Continue
            </button>
          )}
        </div>
      </div>
    </SmoothModal>
  );
};

export default LensSelectionModal;
