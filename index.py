import time

file_name = "log.txt"

for i in range(20):
    with open(file_name, "a") as f:
        f.write(f"This is line {i+1}\n")
    print(f"Appended line {i+1}")
    time.sleep(1)

# const fs = require('fs');

# const fileName = 'log.txt';

# async function appendToFile() {
#     for (let i = 0; i < 20; i++) {
#         const line = `This is line ${i + 1}\n`;
        
#         // Append the line to the file
#         fs.appendFile(fileName, line, (err) => {
#             if (err) {
#                 console.error('Error appending to file:', err);
#             }
#         });

#         console.log(`Appended line ${i + 1}`);

#         // Sleep for 1 second (1000 milliseconds)
#         await new Promise(resolve => setTimeout(resolve, 1000));
#     }
# }

# appendToFile();
