import { notFound } from "next/navigation";
import { getAdminCategories, getAdminPost } from "@/lib/journal/queries";
import { PostEditor } from "./PostEditor";

export const dynamic = "force-dynamic";

export default async function AdminPostPage({ params }: { params: Promise<{ id: string }> }) {
  const [data, categories] = await Promise.all([getAdminPost((await params).id), getAdminCategories()]);
  if (!data) notFound();
  const { post, photos, hidden } = data;

  return (
    <PostEditor
      post={{
        id: post.id,
        isPublished: post.isPublished,
        slug: post.slug,
        values: {
          title: post.title,
          slug: post.slug,
          summary: post.summary ?? "",
          body: post.body,
          categoryId: post.categoryId,
          coverPhotoId: post.coverPhotoId,
          date: post.publishedAt.toISOString().slice(0, 10),
        },
      }}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      photos={photos}
      hidden={hidden}
    />
  );
}
