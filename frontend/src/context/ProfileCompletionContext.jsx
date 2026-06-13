import { createContext, useContext, useRef, useState } from "react";
import CompleteProfileModal from "../components/CompleteProfileModal";
import { useAuth } from "./AuthContext";

const ProfileCompletionContext = createContext();

export const useProfileCompletion = () => useContext(ProfileCompletionContext);

export const ProfileCompletionProvider = ({ children }) => {
  const { user, updateUser } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const pendingActionRef = useRef(null);

  const isProfileComplete = Boolean(user?.phoneNumber);

  const openProfileCompletion = (onCompletedAction = null) => {
    pendingActionRef.current = typeof onCompletedAction === "function" ? onCompletedAction : null;
    setIsModalOpen(true);
  };

  const ensureProfileCompleted = (onCompletedAction = null) => {
    if (!user) return false;
    if (isProfileComplete) return true;
    openProfileCompletion(onCompletedAction);
    return false;
  };

  const handleClose = () => {
    pendingActionRef.current = null;
    setIsModalOpen(false);
  };

  const handleCompleted = (updatedUser) => {
    updateUser(updatedUser);
    setIsModalOpen(false);

    const pendingAction = pendingActionRef.current;
    pendingActionRef.current = null;
    if (typeof pendingAction === "function") {
      pendingAction();
    }
  };

  return (
    <ProfileCompletionContext.Provider
      value={{
        ensureProfileCompleted,
        openProfileCompletion,
        isProfileComplete,
      }}
    >
      {children}
      <CompleteProfileModal
        isOpen={isModalOpen}
        onClose={handleClose}
        onCompleted={handleCompleted}
      />
    </ProfileCompletionContext.Provider>
  );
};
