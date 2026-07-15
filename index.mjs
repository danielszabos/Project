import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import DataLoader from 'dataloader';

// ==========================================
// 1. DATA (in memory, no database)
// ==========================================
const categories = [
  { id: '10', name: 'T-Shirts' },
  { id: '20', name: 'Hoodies' },
];

const products = [
  { id: '1', name: 'TShirt 1', categoryId: '10' },
  { id: '2', name: 'TShirt 2', categoryId: '10' },
  { id: '3', name: 'Hoodie 1', categoryId: '20' },
];

// ==========================================
// 2. SCHEMA
// ==========================================
const typeDefs = `#graphql
  type Product {
    id: ID!
    name: String!
    category: Category!
  }

  type Category {
    id: ID!
    name: String!
  }

  input UpdateProductInput {
    name: String
    categoryId: ID
  }

  input UpdateCategoryInput {
    name: String
  }

  type Query {
    products: [Product]
    categories: [Category]
  }

  type Mutation {
    addProduct(name: String!, categoryId: ID!): Product!
    updateProduct(id: ID!, productData: UpdateProductInput): Product
    deleteProduct(id: ID!): Product

    updateCategory(id: ID!, categoryData: UpdateCategoryInput): Category
    #deleteCategory
  }
`;

// ==========================================
// 3. DATALOADER BATCH FUNCTION
// ==========================================
const batchCategories = async (categoryIds) => {
  console.log(`[BATCH] one lookup for categories: ${categoryIds.join(', ')}`);
  return categoryIds.map(id => categories.find(c => c.id === id));
};

// ==========================================
// 4. RESOLVERS
// ==========================================
let nextId = 4;

const resolvers = {
  Query: {
    products: () => { console.log('[FETCH] all products'); return products; },
    categories: () => categories,
  },

  Mutation: {
    addProduct: (_, args) => {
      const newProduct = {
        id: String(nextId++),
        name: args.name,
        categoryId: args.categoryId,
      };
      products.push(newProduct);
      return newProduct;
    },

    updateProduct: (_, args) => {
      const product = products.find(x => x.id === args.id);
      if (!product) return null;                             
      const data = args.productData || {};                 
      if (data.name !== undefined)       product.name = data.name;
      if (data.categoryId !== undefined) product.categoryId = data.categoryId;
      return product;
    },

    deleteProduct: (_, args) => {
      const index = products.findIndex(x => x.id === args.id);
      if (index === -1) return null;                          
      const [removed] = products.splice(index, 1);
      return removed;
    },

    updateCategory: (_, args) => {
      const category = categories.find(x => x.id === args.id);
      if (!category) return null;                            
      const data = args.categoryData || {};
      if (data.name !== undefined) category.name = data.name;
      return category;
    },
  },

  //deleteCategory: (_, args =>
    //Code for delete Category.

  Product: {
    category: (parent, _, context) =>
      context.categoryLoader.load(parent.categoryId),
  },
};

// ==========================================
// 5. SERVER
// ==========================================
const server = new ApolloServer({ typeDefs, resolvers });

const { url } = await startStandaloneServer(server, {
  listen: { port: 4000 },
  // Fresh DataLoader per request, stored in context
  context: async () => ({
    categoryLoader: new DataLoader(batchCategories),
  }),
});

console.log(`Server running at: ${url}`);