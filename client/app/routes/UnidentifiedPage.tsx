import { Navigate } from "react-router";
import UnidentifiedTracks from "~/components/UnidentifiedTracks";
import { useAppContext } from "~/providers/AppProvider";

export default function UnidentifiedPage() {
  const { user } = useAppContext();
  if (!user) return <Navigate to="/" replace />;
  return (
    <main className="w-full min-h-screen mt-8 sm:mt-10 flex justify-center px-4 sm:px-10">
      <title>Unidentified tracks - Kebab</title>
      <UnidentifiedTracks />
    </main>
  );
}
