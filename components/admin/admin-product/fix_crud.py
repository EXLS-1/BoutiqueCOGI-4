with open(r'c:\\boutiquecogi4\\components\\admin\\admin-product\\admin-product-crud.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Keep only first 53 lines (the clean version)
cleaned = lines[:53]

with open(r'c:\\boutiquecogi4\\components\\admin\\admin-product\\admin-product-crud.tsx', 'w', encoding='utf-8') as f:
    f.writelines(cleaned)

print('File cleaned successfully,', len(cleaned), 'lines kept')