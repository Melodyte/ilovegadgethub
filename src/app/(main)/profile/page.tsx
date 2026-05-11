import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getUserProfile } from "@/lib/db/users";
import { ProfileDashboard } from "@/components/profile/ProfileDashboard";

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    redirect("/auth/signin?callbackUrl=%2Fprofile");
  }

  const profile = await getUserProfile(session.user.id);

  if (!profile) {
    redirect("/auth/signin?callbackUrl=%2Fprofile");
  }

  return (
    <ProfileDashboard
      user={{
        name: profile.name || "User",
        email: profile.email,
        image: profile.image,
        bio: profile.bio,
        website: profile.website,
        emailVerified: Boolean(profile.emailVerified),
        favorites: profile.favorites.map((favorite) => ({
          id: favorite.id,
          device: {
            name: favorite.device.name,
            slug: favorite.device.slug,
            mainImage: favorite.device.mainImage,
            brand: {
              name: favorite.device.brand.name,
            },
          },
        })),
        reviews: profile.reviews.map((review) => ({
          id: review.id,
          title: review.title,
          status: review.status,
          createdAt: review.createdAt.toISOString(),
          device: {
            name: review.device.name,
            slug: review.device.slug,
          },
        })),
      }}
    />
  );
}
