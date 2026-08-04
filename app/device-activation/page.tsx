import { DeviceActivationForm } from "@/components/device-activation/device-activation-form";

export default async function DeviceActivationPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code = "" } = await searchParams;
  return <DeviceActivationForm initialCode={code} />;
}
