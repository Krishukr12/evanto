import { PrismaClient } from '@prisma/client';
import { getVenueImageUrl, getBlogImageUrl } from '@venue-manager/utils';

const prisma = new PrismaClient();

async function main() {
  console.log('🖼️  Fixing image URLs...');

  const venueImages = await prisma.venueImage.findMany({
    orderBy: [{ venueId: 'asc' }, { sortOrder: 'asc' }],
  });

  let venueImageCount = 0;
  for (const [index, image] of venueImages.entries()) {
    await prisma.venueImage.update({
      where: { id: image.id },
      data: { url: getVenueImageUrl(index) },
    });
    venueImageCount++;
  }
  console.log(`✅ Updated ${venueImageCount} venue images`);

  const blogPosts = await prisma.blogPost.findMany({ orderBy: { createdAt: 'asc' } });
  for (const [index, post] of blogPosts.entries()) {
    await prisma.blogPost.update({
      where: { id: post.id },
      data: { coverImage: getBlogImageUrl(index) },
    });
  }
  console.log(`✅ Updated ${blogPosts.length} blog cover images`);

  console.log('🎉 All image URLs fixed!');
}

main()
  .catch((e) => {
    console.error('❌ Fix failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
